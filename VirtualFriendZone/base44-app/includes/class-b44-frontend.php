<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Shortcode, asset enqueueing and the bootstrap data handed to the React app. */
class B44_Frontend {
	private static $enqueued = false;

	private static function has_shortcode_now() {
		$post = get_post();
		return $post && is_singular() && has_shortcode( $post->post_content, 'base44_app' );
	}

	/** Pages with the app contain per-user data: keep them out of page caches. */
	public static function maybe_nocache() {
		if ( self::has_shortcode_now() ) {
			if ( ! defined( 'DONOTCACHEPAGE' ) ) {
				define( 'DONOTCACHEPAGE', true );
			}
			nocache_headers();
		}
	}

	public static function maybe_enqueue() {
		if ( self::has_shortcode_now() ) {
			self::enqueue();
		}
	}

	/** Stripe return links and billing-portal return URL. */
	public static function app_url() {
		$override = B44_Settings::get( 'app_url' );
		if ( $override ) {
			return $override;
		}
		return (string) get_option( 'b44_app_url', '' );
	}

	private static function config() {
		$permalink = get_permalink() ?: home_url( '/' );
		$user      = is_user_logged_in() ? B44_Data::user_payload( wp_get_current_user() ) : null;
		return array(
			'restUrl'     => esc_url_raw( rest_url( B44_Rest::NS ) ),
			'ajaxUrl'     => esc_url_raw( admin_url( 'admin-ajax.php' ) ),
			'nonce'       => wp_create_nonce( 'wp_rest' ),
			'loginUrl'    => wp_login_url( $permalink ),
			'registerUrl' => get_option( 'users_can_register' ) ? wp_registration_url() : null,
			'logoutUrl'   => wp_logout_url( $permalink ),
			'user'        => $user,
		);
	}

	public static function enqueue() {
		if ( self::$enqueued ) {
			return;
		}
		self::$enqueued = true;
		$css = B44_DIR . 'assets/app.css';
		$js  = B44_DIR . 'assets/app.js';
		wp_enqueue_style( 'b44-app', B44_URL . 'assets/app.css', array(), file_exists( $css ) ? filemtime( $css ) : B44_VERSION );
		wp_enqueue_script( 'b44-app', B44_URL . 'assets/app.js', array(), file_exists( $js ) ? filemtime( $js ) : B44_VERSION, array( 'in_footer' => true, 'strategy' => 'defer' ) );
		$json = wp_json_encode( self::config(), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT );
		wp_add_inline_script( 'b44-app', 'window.B44_CONFIG = ' . $json . ';', 'before' );
	}

	public static function shortcode( $atts ) {
		$atts = shortcode_atts( array( 'theme' => 'auto', 'offset' => '0' ), $atts, 'base44_app' );
		self::enqueue();
		$post = get_post();
		if ( $post && is_singular() ) { // remember where the app lives for Stripe return links
			$url = get_permalink( $post );
			if ( $url && get_option( 'b44_app_url' ) !== $url ) {
				update_option( 'b44_app_url', $url, false );
			}
		}
		$theme  = in_array( $atts['theme'], array( 'light', 'dark' ), true ) ? $atts['theme'] : 'auto';
		$offset = absint( $atts['offset'] );
		$style  = '--b44-top-offset:calc(var(--wp-admin--admin-bar--height, 0px) + ' . $offset . 'px)';
		return '<div id="base44-root" class="b44-root" data-theme="' . esc_attr( $theme ) . '" style="' . esc_attr( $style ) . '"><noscript>This app needs JavaScript enabled.</noscript></div>';
	}
}
