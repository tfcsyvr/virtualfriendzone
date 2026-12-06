<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Stripe subscriptions via the plain Stripe REST API (no SDK needed).
 * The plan is cached in user meta and refreshed by webhooks and, as a safety
 * net, by a short-lived live lookup.
 */
class B44_Billing {

	public static function configured() {
		return B44_Settings::is_set( 'stripe_secret' );
	}

	private static function stripe( $method, $path, $params = array() ) {
		$key = B44_Settings::get( 'stripe_secret' );
		if ( ! $key ) {
			return new WP_Error( 'no_stripe', 'Payments are not available right now.' );
		}
		$url  = 'https://api.stripe.com/v1' . $path;
		$args = array( 'method' => $method, 'timeout' => 25, 'headers' => array( 'Authorization' => 'Bearer ' . $key ) );
		if ( 'GET' === $method ) {
			if ( $params ) {
				$url .= '?' . http_build_query( $params );
			}
		} else {
			$args['body']                    = http_build_query( $params );
			$args['headers']['Content-Type'] = 'application/x-www-form-urlencoded';
		}
		$res = wp_remote_request( $url, $args );
		if ( is_wp_error( $res ) ) {
			return $res;
		}
		$code = wp_remote_retrieve_response_code( $res );
		$body = json_decode( wp_remote_retrieve_body( $res ), true );
		if ( $code >= 400 ) {
			$msg = isset( $body['error']['message'] ) ? $body['error']['message'] : 'Stripe request failed.';
			error_log( 'b44 stripe error: ' . $msg ); // phpcs:ignore
			return new WP_Error( 'stripe_error', 'The payment service reported a problem.', array( 'status' => 502 ) );
		}
		return is_array( $body ) ? $body : array();
	}

	/* ---------- plan resolution ---------- */

	private static function map_lines( $text ) {
		$out = array();
		foreach ( preg_split( '/\r?\n/', (string) $text ) as $line ) {
			if ( false !== strpos( $line, '=' ) ) {
				list( $k, $v ) = array_map( 'trim', explode( '=', $line, 2 ) );
				if ( $k && in_array( $v, array( 'plus', 'pro' ), true ) ) {
					$out[ $k ] = $v;
				}
			}
		}
		return $out;
	}

	private static function price_plans() {
		return array(
			B44_Settings::get( 'price_plus_monthly' ) => 'plus',
			B44_Settings::get( 'price_plus_yearly' )  => 'plus',
			B44_Settings::get( 'price_pro_monthly' )  => 'pro',
			B44_Settings::get( 'price_pro_yearly' )   => 'pro',
		);
	}

	public static function price_id( $plan, $interval ) {
		$key = 'price_' . $plan . '_' . ( 'yearly' === $interval ? 'yearly' : 'monthly' );
		return in_array( $plan, array( 'plus', 'pro' ), true ) ? (string) B44_Settings::get( $key ) : '';
	}

	private static function plan_of_sub( $sub ) {
		$price   = isset( $sub['items']['data'][0]['price'] ) ? $sub['items']['data'][0]['price'] : array();
		$price_id = isset( $price['id'] ) ? $price['id'] : '';
		$product = isset( $price['product'] ) ? ( is_array( $price['product'] ) ? $price['product']['id'] : $price['product'] ) : '';
		$prices  = self::price_plans();
		if ( $price_id && isset( $prices[ $price_id ] ) ) {
			return $prices[ $price_id ];
		}
		$products = self::map_lines( B44_Settings::get( 'product_map' ) );
		if ( $product && isset( $products[ $product ] ) ) {
			return $products[ $product ];
		}
		$nick = strtolower( isset( $price['nickname'] ) ? (string) $price['nickname'] : '' );
		if ( false !== strpos( $nick, 'pro' ) ) {
			return 'pro';
		}
		return false !== strpos( $nick, 'plus' ) ? 'plus' : 'free';
	}

	private static function is_bypass( $user ) {
		if ( user_can( $user, 'manage_options' ) ) {
			return true;
		}
		$emails = array_filter( array_map( 'strtolower', array_map( 'trim', preg_split( '/\r?\n/', (string) B44_Settings::get( 'bypass_emails' ) ) ) ) );
		return in_array( strtolower( $user->user_email ), $emails, true );
	}

	public static function get_plan( $user_id ) {
		$user = get_userdata( $user_id );
		if ( ! $user ) {
			return 'free';
		}
		if ( self::is_bypass( $user ) ) {
			return 'pro';
		}
		$plan = get_user_meta( $user_id, 'b44_plan', true );
		$plan = in_array( $plan, array( 'plus', 'pro' ), true ) ? $plan : 'free';
		if ( ! self::configured() ) {
			return $plan;
		}
		$checked  = (int) get_user_meta( $user_id, 'b44_plan_checked', true );
		$has_cust = (bool) get_user_meta( $user_id, 'b44_stripe_customer', true );
		$ttl      = 'free' !== $plan ? 600 : ( $has_cust ? 120 : 3600 );
		if ( time() - $checked > $ttl ) {
			$synced = self::sync_user( $user );
			if ( is_wp_error( $synced ) ) {
				update_user_meta( $user_id, 'b44_plan_checked', time() - $ttl + 60 ); // retry in a minute
			} else {
				$plan = $synced['plan'];
			}
		}
		return $plan;
	}

	private static function find_customer( $user ) {
		$id = get_user_meta( $user->ID, 'b44_stripe_customer', true );
		if ( $id ) {
			return $id;
		}
		$res = self::stripe( 'GET', '/customers', array( 'email' => $user->user_email, 'limit' => 1 ) );
		if ( is_wp_error( $res ) ) {
			return $res;
		}
		if ( ! empty( $res['data'][0]['id'] ) ) {
			update_user_meta( $user->ID, 'b44_stripe_customer', $res['data'][0]['id'] );
			return $res['data'][0]['id'];
		}
		return '';
	}

	/** Query Stripe and cache the result. Returns array( plan, status, period_end ) or WP_Error. */
	public static function sync_user( $user ) {
		$cust = self::find_customer( $user );
		if ( is_wp_error( $cust ) ) {
			return $cust;
		}
		$result = array( 'plan' => 'free', 'status' => 'none', 'period_end' => 0, 'customer' => $cust );
		if ( $cust ) {
			$subs = self::stripe( 'GET', '/subscriptions', array( 'customer' => $cust, 'status' => 'all', 'limit' => 10 ) );
			if ( is_wp_error( $subs ) ) {
				return $subs;
			}
			foreach ( (array) ( isset( $subs['data'] ) ? $subs['data'] : array() ) as $sub ) {
				if ( in_array( $sub['status'], array( 'active', 'trialing' ), true ) ) {
					$plan = self::plan_of_sub( $sub );
					if ( 'pro' === $plan || 'free' === $result['plan'] || 'none' === $result['status'] ) {
						$result = array( 'plan' => $plan, 'status' => $sub['status'], 'period_end' => (int) $sub['current_period_end'], 'customer' => $cust );
					}
				}
			}
		}
		update_user_meta( $user->ID, 'b44_plan', $result['plan'] );
		update_user_meta( $user->ID, 'b44_plan_status', $result['status'] );
		update_user_meta( $user->ID, 'b44_period_end', $result['period_end'] );
		update_user_meta( $user->ID, 'b44_plan_checked', time() );
		return $result;
	}

	/* ---------- Checkout / portal ---------- */

	private static function ensure_customer( $user ) {
		$cust = self::find_customer( $user );
		if ( is_wp_error( $cust ) || $cust ) {
			return $cust;
		}
		$res = self::stripe( 'POST', '/customers', array(
			'email'    => $user->user_email,
			'name'     => $user->display_name,
			'metadata' => array( 'wp_user_id' => $user->ID, 'site' => home_url() ),
		) );
		if ( is_wp_error( $res ) ) {
			return $res;
		}
		update_user_meta( $user->ID, 'b44_stripe_customer', $res['id'] );
		return $res['id'];
	}

	public static function checkout( $user, $plan, $interval ) {
		$price = self::price_id( $plan, $interval );
		if ( ! $price ) {
			return new WP_Error( 'bad_plan', 'Invalid plan.', array( 'status' => 400 ) );
		}
		$app = B44_Frontend::app_url();
		if ( ! $app ) {
			return new WP_Error( 'no_app_url', 'Checkout is unavailable right now.', array( 'status' => 400 ) );
		}
		$cust = self::ensure_customer( $user );
		if ( is_wp_error( $cust ) ) {
			return $cust;
		}
		$meta = array( 'b44_user_id' => $user->ID, 'plan' => $plan );
		$res  = self::stripe( 'POST', '/checkout/sessions', array(
			'customer'             => $cust,
			'mode'                 => 'subscription',
			'payment_method_types' => array( 'card' ),
			'line_items'           => array( array( 'price' => $price, 'quantity' => 1 ) ),
			'success_url'          => $app . '#/Settings?subscribed=true',
			'cancel_url'           => $app . '#/pricing',
			'client_reference_id'  => (string) $user->ID,
			'metadata'             => $meta,
			'subscription_data'    => array( 'metadata' => $meta ),
		) );
		return is_wp_error( $res ) ? $res : array( 'url' => $res['url'] );
	}

	public static function portal( $user ) {
		$cust = self::find_customer( $user );
		if ( is_wp_error( $cust ) ) {
			return $cust;
		}
		if ( ! $cust ) {
			return new WP_Error( 'no_customer', 'No Stripe customer found for this account.', array( 'status' => 404 ) );
		}
		$synced = self::sync_user( $user );
		if ( is_wp_error( $synced ) ) {
			return $synced;
		}
		$url = null;
		$app = B44_Frontend::app_url();
		if ( $app ) {
			$s = self::stripe( 'POST', '/billing_portal/sessions', array( 'customer' => $cust, 'return_url' => $app . '#/Settings' ) );
			if ( ! is_wp_error( $s ) ) {
				$url = $s['url'];
			}
		}
		return array(
			'url'                => $url,
			'plan'               => $synced['plan'],
			'status'             => $synced['status'],
			'current_period_end' => $synced['period_end'] ?: null,
		);
	}

	public static function cancel_all( $user ) {
		if ( ! self::configured() ) {
			return;
		}
		$cust = get_user_meta( $user->ID, 'b44_stripe_customer', true );
		if ( ! $cust ) {
			return;
		}
		$subs = self::stripe( 'GET', '/subscriptions', array( 'customer' => $cust, 'status' => 'all', 'limit' => 20 ) );
		if ( is_wp_error( $subs ) ) {
			return;
		}
		foreach ( (array) $subs['data'] as $sub ) {
			if ( in_array( $sub['status'], array( 'active', 'trialing', 'past_due', 'unpaid' ), true ) ) {
				self::stripe( 'DELETE', '/subscriptions/' . rawurlencode( $sub['id'] ) );
			}
		}
	}

	/* ---------- Webhook ---------- */

	public static function verify_signature( $payload, $header ) {
		$secret = B44_Settings::get( 'stripe_webhook_secret' );
		if ( ! $secret || ! $header ) {
			return false;
		}
		$t  = '';
		$v1 = array();
		foreach ( explode( ',', $header ) as $part ) {
			$kv = explode( '=', trim( $part ), 2 );
			if ( 2 === count( $kv ) ) {
				if ( 't' === $kv[0] ) {
					$t = $kv[1];
				} elseif ( 'v1' === $kv[0] ) {
					$v1[] = $kv[1];
				}
			}
		}
		if ( ! $t || ! $v1 || abs( time() - (int) $t ) > 300 ) {
			return false;
		}
		$expected = hash_hmac( 'sha256', $t . '.' . $payload, $secret );
		foreach ( $v1 as $sig ) {
			if ( hash_equals( $expected, $sig ) ) {
				return true;
			}
		}
		return false;
	}

	public static function handle_event( $event ) {
		$type = isset( $event['type'] ) ? $event['type'] : '';
		$obj  = isset( $event['data']['object'] ) ? $event['data']['object'] : array();
		$user = null;
		if ( 'checkout.session.completed' === $type ) {
			$uid = isset( $obj['client_reference_id'] ) ? absint( $obj['client_reference_id'] ) : 0;
			$user = $uid ? get_userdata( $uid ) : null;
			if ( $user && ! empty( $obj['customer'] ) ) {
				update_user_meta( $user->ID, 'b44_stripe_customer', sanitize_text_field( $obj['customer'] ) );
			}
		} elseif ( 0 === strpos( $type, 'customer.subscription.' ) && ! empty( $obj['customer'] ) ) {
			$found = get_users( array( 'meta_key' => 'b44_stripe_customer', 'meta_value' => sanitize_text_field( $obj['customer'] ), 'number' => 1 ) ); // phpcs:ignore
			if ( $found ) {
				$user = $found[0];
			} else {
				$cust = self::stripe( 'GET', '/customers/' . rawurlencode( $obj['customer'] ) );
				if ( ! is_wp_error( $cust ) && ! empty( $cust['email'] ) ) {
					$user = get_user_by( 'email', $cust['email'] );
					if ( $user ) {
						update_user_meta( $user->ID, 'b44_stripe_customer', $obj['customer'] );
					}
				}
			}
		}
		if ( $user ) {
			self::sync_user( $user );
		}
	}
}
