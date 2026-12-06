<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** REST API under /wp-json/b44app/v1 (replaces Base44 entity API + backend functions). */
class B44_Rest {
	const NS = 'b44app/v1';

	const SCENARIOS = array(
		'at a cozy coffee shop ☕', 'on a sunset walk 🌅', 'at the gym 🏋️', 'reading in the park 📖', 'cooking a new recipe 🍳',
		'at a rooftop party 🎉', 'stargazing 🌌', 'at a bookstore 📚', 'on a rainy day indoors 🌧️', 'at a beachside café 🌊',
		'exploring the city 🏙️', 'at a late-night diner 🌙',
	);

	public static function register_routes() {
		$auth = array( __CLASS__, 'require_login' );
		register_rest_route( self::NS, '/entities/(?P<entity>AvatarProfile|MoodLog)', array(
			array( 'methods' => 'GET', 'callback' => array( __CLASS__, 'entity_list' ), 'permission_callback' => $auth ),
			array( 'methods' => 'POST', 'callback' => array( __CLASS__, 'entity_create' ), 'permission_callback' => $auth ),
		) );
		register_rest_route( self::NS, '/entities/(?P<entity>AvatarProfile|MoodLog)/(?P<id>\d+)', array(
			array( 'methods' => 'GET', 'callback' => array( __CLASS__, 'entity_get' ), 'permission_callback' => $auth ),
			array( 'methods' => 'PATCH,PUT', 'callback' => array( __CLASS__, 'entity_update' ), 'permission_callback' => $auth ),
			array( 'methods' => 'DELETE', 'callback' => array( __CLASS__, 'entity_delete' ), 'permission_callback' => $auth ),
		) );
		register_rest_route( self::NS, '/me', array(
			array( 'methods' => 'GET', 'callback' => array( __CLASS__, 'me_get' ), 'permission_callback' => $auth ),
			array( 'methods' => 'PATCH,POST', 'callback' => array( __CLASS__, 'me_update' ), 'permission_callback' => $auth ),
		) );
		register_rest_route( self::NS, '/fn/(?P<fn>[A-Za-z]+)', array(
			'methods' => 'POST', 'callback' => array( __CLASS__, 'run_function' ), 'permission_callback' => $auth,
		) );
		register_rest_route( self::NS, '/upload', array(
			'methods' => 'POST', 'callback' => array( __CLASS__, 'upload' ), 'permission_callback' => $auth,
		) );
		register_rest_route( self::NS, '/upload/(?P<id>\d+)', array(
			'methods' => 'DELETE', 'callback' => array( __CLASS__, 'upload_delete' ), 'permission_callback' => $auth,
		) );
		register_rest_route( self::NS, '/stripe/webhook', array(
			'methods' => 'POST', 'callback' => array( __CLASS__, 'stripe_webhook' ), 'permission_callback' => '__return_true',
		) );
	}

	public static function require_login() {
		if ( is_user_logged_in() ) {
			return true;
		}
		return new WP_Error( 'rest_forbidden', 'Unauthorized', array( 'status' => 401 ) );
	}

	/** Never let a proxy/CDN cache API responses. */
	public static function no_store_headers( $result, $server, $request ) {
		if ( 0 === strpos( $request->get_route(), '/' . self::NS ) ) {
			$result->header( 'Cache-Control', 'no-store, private' );
		}
		return $result;
	}

	private static function out( $data, $status = 200 ) {
		return new WP_REST_Response( $data, $status );
	}

	private static function fail( $err, $status = null ) {
		if ( is_wp_error( $err ) ) {
			$d      = $err->get_error_data();
			$status = $status ?: ( is_array( $d ) && isset( $d['status'] ) ? (int) $d['status'] : 400 );
			return new WP_REST_Response( array( 'error' => $err->get_error_message() ), $status );
		}
		return new WP_REST_Response( array( 'error' => (string) $err ), $status ?: 400 );
	}

	/* ---------- Entities ---------- */

	public static function entity_list( $req ) {
		return self::out( array( 'items' => B44_Data::list_for_user( $req['entity'], get_current_user_id() ) ) );
	}

	public static function entity_get( $req ) {
		$rec = B44_Data::get_owned( $req['entity'], $req['id'], get_current_user_id() );
		return $rec ? self::out( $rec ) : self::fail( 'Not found', 404 );
	}

	public static function entity_create( $req ) {
		$uid = get_current_user_id();
		if ( 'AvatarProfile' === $req['entity'] ) {
			$plan  = B44_Billing::get_plan( $uid );
			$limit = 'pro' === $plan ? PHP_INT_MAX : ( 'plus' === $plan ? 3 : 1 );
			if ( B44_Data::count_for_user( 'AvatarProfile', $uid ) >= $limit ) {
				return self::fail( 'Your plan\'s friend limit has been reached.', 403 );
			}
		} elseif ( B44_Data::count_for_user( 'MoodLog', $uid ) >= 1000 ) {
			return self::fail( 'Mood log limit reached.', 403 );
		}
		$rec = B44_Data::create( $req['entity'], $req->get_json_params(), $uid );
		return is_wp_error( $rec ) ? self::fail( $rec ) : self::out( $rec, 201 );
	}

	public static function entity_update( $req ) {
		$rec = B44_Data::update( $req['entity'], $req['id'], $req->get_json_params(), get_current_user_id() );
		return is_wp_error( $rec ) ? self::fail( $rec, 'not_found' === $rec->get_error_code() ? 404 : 400 ) : self::out( $rec );
	}

	public static function entity_delete( $req ) {
		$r = B44_Data::delete( $req['entity'], $req['id'], get_current_user_id() );
		return is_wp_error( $r ) ? self::fail( $r, 404 ) : self::out( array( 'success' => true ) );
	}

	/* ---------- Account ---------- */

	public static function me_get() {
		return self::out( B44_Data::user_payload( wp_get_current_user() ) );
	}

	public static function me_update( $req ) {
		B44_Data::update_profile( get_current_user_id(), $req->get_json_params() );
		return self::out( B44_Data::user_payload( wp_get_current_user() ) );
	}

	/* ---------- Uploads ---------- */

	public static function upload( $req ) {
		if ( B44_Plan_Guard::needs( 'pro' ) ) { // media features are Pro-only in the UI
			return self::fail( 'Photo uploads are available on the Pro plan.', 403 );
		}
		$files = $req->get_file_params();
		$r     = B44_Files::handle_upload( get_current_user_id(), isset( $files['file'] ) ? $files['file'] : null, (string) $req->get_param( 'file_type' ) );
		return is_wp_error( $r ) ? self::fail( $r, 400 ) : self::out( $r, 201 );
	}

	public static function upload_delete( $req ) {
		$r = B44_Files::delete_for_user( $req['id'], get_current_user_id() );
		return is_wp_error( $r ) ? self::fail( $r, 404 ) : self::out( array( 'success' => true ) );
	}

	/* ---------- Rate limiting ---------- */

	private static function throttle( $uid, $bucket, $per_minute ) {
		$minute = (int) floor( time() / 60 );
		$k      = 'b44_rl_' . $bucket . '_' . $uid . '_' . $minute;
		$n      = (int) get_transient( $k ) + 1;
		set_transient( $k, $n, 90 );
		if ( $n > $per_minute ) {
			return new WP_Error( 'rate_limited', 'Slow down a little and try again in a minute.', array( 'status' => 429 ) );
		}
		$day = 'b44_day_' . $uid . '_' . gmdate( 'Ymd' );
		$d   = (int) get_transient( $day ) + 1;
		set_transient( $day, $d, DAY_IN_SECONDS );
		if ( $d > (int) B44_Settings::get( 'daily_cap' ) ) {
			return new WP_Error( 'daily_cap', 'Daily usage limit reached. Please come back tomorrow.', array( 'status' => 429 ) );
		}
		return true;
	}

	/* ---------- Backend functions ---------- */

	public static function run_function( $req ) {
		$name = $req['fn'];
		$body = $req->get_json_params();
		$body = is_array( $body ) ? $body : array();
		$uid  = get_current_user_id();
		$user = wp_get_current_user();

		$routes = array(
			'friendChatReply'        => array( 'chat', 1 ),
			'friendVoiceReply'       => array( 'voice', 1 ),
			'friendLifeUpdate'       => array( 'life', 1 ),
			'friendTranslateMessage' => array( 'translate', 1 ),
			'friendAnalyzeMedia'     => array( 'analyze', 0.25 ),
			'friendCreateAvatar'     => array( 'avatar', 0.25 ),
			'textToSpeech'           => array( 'tts', 1 ),
			'createCheckoutSession'  => array( 'checkout', 0.25 ),
			'createPortalSession'    => array( 'portal', 0.5 ),
			'deleteAccount'          => array( 'delete', 0.1 ),
		);
		if ( ! isset( $routes[ $name ] ) ) {
			return self::fail( 'Unknown function', 404 );
		}
		$limit = max( 1, (int) round( (int) B44_Settings::get( 'rate_per_minute' ) * $routes[ $name ][1] ) );
		$ok    = self::throttle( $uid, $routes[ $name ][0], $limit );
		if ( is_wp_error( $ok ) ) {
			return self::fail( $ok );
		}
		$method = 'fn_' . $routes[ $name ][0];
		$r      = self::$method( $body, $user );
		if ( is_wp_error( $r ) ) {
			return self::fail( $r );
		}
		return self::out( $r );
	}

	private static function first_name( $user ) {
		$full = trim( $user->first_name . ' ' . $user->last_name );
		$full = '' !== $full ? $full : $user->display_name;
		$parts = preg_split( '/\s+/', trim( $full ) );
		return $parts ? $parts[0] : '';
	}

	private static function profile_from( $body, $user ) {
		$id = isset( $body['profileId'] ) && is_string( $body['profileId'] ) ? $body['profileId'] : '';
		if ( '' === $id ) {
			return new WP_Error( 'missing', 'profileId is required', array( 'status' => 400 ) );
		}
		$p = B44_Data::get_owned( 'AvatarProfile', $id, $user->ID );
		return $p ? $p : new WP_Error( 'not_found', 'Not found', array( 'status' => 404 ) );
	}

	private static function fn_chat( $body, $user ) {
		$p = self::profile_from( $body, $user );
		if ( is_wp_error( $p ) ) {
			return $p;
		}
		$history = isset( $p['chat_history'] ) && is_array( $p['chat_history'] ) ? array_slice( $p['chat_history'], -10 ) : array();
		if ( ! $history ) {
			return new WP_Error( 'empty', 'No conversation to reply to', array( 'status' => 400 ) );
		}
		return self::mood_reply( B44_Prompts::chat( $p, $history, self::first_name( $user ) ) );
	}

	private static function mood_reply( $prompt ) {
		$r = B44_AI::llm( $prompt . "\n\nReturn JSON of the form {\"reply\": \"<your message>\", \"mood\": \"<one of: " . implode( ', ', B44_Prompts::MOODS ) . ">\"}.", true );
		if ( is_wp_error( $r ) ) {
			return $r;
		}
		$reply = isset( $r['reply'] ) ? trim( (string) $r['reply'] ) : ( isset( $r['_raw'] ) ? trim( (string) $r['_raw'] ) : '' );
		if ( '' === $reply ) {
			return new WP_Error( 'empty_reply', 'The AI returned an empty reply.', array( 'status' => 502 ) );
		}
		$mood = isset( $r['mood'] ) && in_array( $r['mood'], B44_Prompts::MOODS, true ) ? $r['mood'] : null;
		return array( 'reply' => $reply, 'mood' => $mood );
	}

	private static function fn_voice( $body, $user ) {
		if ( B44_Plan_Guard::needs( 'plus' ) ) {
			return new WP_Error( 'plan', 'Voice calls are available on the Plus plan.', array( 'status' => 403 ) );
		}
		$p = self::profile_from( $body, $user );
		if ( is_wp_error( $p ) ) {
			return $p;
		}
		$first = self::first_name( $user );
		if ( isset( $body['greeting'] ) && true === $body['greeting'] ) {
			$g = B44_AI::llm( B44_Prompts::greeting( $p, $first ), false, array(), 200 );
			return is_wp_error( $g ) ? $g : array( 'reply' => trim( $g ) );
		}
		$msg = isset( $body['message'] ) && is_string( $body['message'] ) ? trim( $body['message'] ) : '';
		if ( '' === $msg ) {
			return new WP_Error( 'missing', 'message is required', array( 'status' => 400 ) );
		}
		if ( mb_strlen( $msg ) > 2000 ) {
			return new WP_Error( 'long', 'message is too long', array( 'status' => 400 ) );
		}
		$hist   = isset( $p['chat_history'] ) && is_array( $p['chat_history'] ) ? $p['chat_history'] : array();
		$recent = array_slice( array_merge( $hist, array( array( 'role' => 'user', 'message' => $msg ) ) ), -10 );
		return self::mood_reply( B44_Prompts::voice( $p, $recent, $first ) );
	}

	private static function fn_life( $body, $user ) {
		$p = self::profile_from( $body, $user );
		if ( is_wp_error( $p ) ) {
			return $p;
		}
		$loc = self::SCENARIOS[ array_rand( self::SCENARIOS ) ];
		$t   = B44_AI::llm( B44_Prompts::life_update( $p, $loc ), false, array(), 300 );
		return is_wp_error( $t ) ? $t : array( 'text' => trim( $t ), 'location' => $loc );
	}

	private static function fn_translate( $body, $user ) {
		if ( B44_Plan_Guard::needs( 'pro' ) ) {
			return new WP_Error( 'plan', 'Translation is available on the Pro plan.', array( 'status' => 403 ) );
		}
		$text = isset( $body['text'] ) && is_string( $body['text'] ) ? trim( $body['text'] ) : '';
		$lang = isset( $body['language'] ) && is_string( $body['language'] ) ? trim( $body['language'] ) : '';
		if ( '' === $text ) {
			return new WP_Error( 'missing', 'text is required', array( 'status' => 400 ) );
		}
		if ( mb_strlen( $text ) > 2000 ) {
			return new WP_Error( 'long', 'text is too long', array( 'status' => 400 ) );
		}
		if ( '' === $lang || mb_strlen( $lang ) > 40 ) {
			return new WP_Error( 'missing', 'language is required', array( 'status' => 400 ) );
		}
		$t = B44_AI::llm( 'Translate the following message into ' . $lang . ". Reply with only the translation, no explanation or quotation marks.\n\n\"\"\"" . $text . '"""', false, array(), 1200 );
		return is_wp_error( $t ) ? $t : array( 'translation' => trim( $t ) );
	}

	private static function uris( $list, $max ) {
		$out = array();
		foreach ( (array) $list as $u ) {
			if ( is_string( $u ) && '' !== trim( $u ) ) {
				$out[] = trim( $u );
			}
		}
		return array_slice( $out, 0, $max );
	}

	private static function load_images( $uris, $uid ) {
		if ( ! B44_Files::all_owned( $uris, $uid ) ) {
			return new WP_Error( 'forbidden', 'You can only use media you uploaded', array( 'status' => 403 ) );
		}
		$imgs = array();
		foreach ( $uris as $u ) {
			$i = B44_Files::read_for_ai( $u, $uid );
			if ( $i ) {
				$imgs[] = $i;
			}
		}
		return $imgs;
	}

	private static function fn_analyze( $body, $user ) {
		if ( B44_Plan_Guard::needs( 'pro' ) ) {
			return new WP_Error( 'plan', 'Photo analysis is available on the Pro plan.', array( 'status' => 403 ) );
		}
		$uris = self::uris( isset( $body['fileUris'] ) ? $body['fileUris'] : array(), 7 );
		if ( ! $uris ) {
			return new WP_Error( 'missing', 'fileUris is required', array( 'status' => 400 ) );
		}
		if ( count( $uris ) > 6 ) {
			return new WP_Error( 'many', 'Too many files', array( 'status' => 400 ) );
		}
		$imgs = self::load_images( $uris, $user->ID );
		if ( is_wp_error( $imgs ) || ! $imgs ) {
			return is_wp_error( $imgs ) ? $imgs : new WP_Error( 'bad_media', 'Could not read the uploaded media.', array( 'status' => 400 ) );
		}
		$schema = "\n\nReturn JSON with keys: friend_name (string), gender (string), personalities (array of strings), interests (array of strings), avatar_style (string), appearance (object with skin_tone, hair_color, hair_style, eye_color), bio (string).";
		$r      = B44_AI::llm( B44_Prompts::media_analysis() . $schema, true, $imgs, 1500 );
		if ( is_wp_error( $r ) ) {
			return $r;
		}
		unset( $r['_raw'] );
		return B44_Data::clean( $r );
	}

	private static function fn_avatar( $body, $user ) {
		$d = isset( $body['draft'] ) && is_array( $body['draft'] ) ? B44_Data::clean( $body['draft'] ) : null;
		if ( ! $d || empty( $d['friend_name'] ) || empty( $d['avatar_style'] ) ) {
			return new WP_Error( 'missing', 'A draft with friend_name and avatar_style is required', array( 'status' => 400 ) );
		}
		$d['friend_name'] = mb_substr( (string) $d['friend_name'], 0, 60 );
		$allowed_styles   = array( 'anime', 'realistic', 'cartoon', 'pixel_art', 'watercolor', 'cyberpunk' );
		if ( ! in_array( $d['avatar_style'], $allowed_styles, true ) ) {
			return new WP_Error( 'bad_style', 'Unknown avatar style', array( 'status' => 400 ) );
		}
		$uris = self::uris( isset( $body['referenceFileUris'] ) ? $body['referenceFileUris'] : array(), 6 );
		$refs = array();
		if ( $uris ) {
			if ( B44_Plan_Guard::needs( 'pro' ) ) {
				return new WP_Error( 'plan', 'Reference photos are available on the Pro plan.', array( 'status' => 403 ) );
			}
			$refs = self::load_images( $uris, $user->ID );
			if ( is_wp_error( $refs ) ) {
				return $refs;
			}
		}
		$bytes = B44_AI::image( B44_Prompts::avatar( $d, count( $refs ) > 0 ), $refs );
		if ( is_wp_error( $bytes ) ) {
			return $bytes;
		}
		$url = B44_Files::save_avatar( $bytes, $user->ID );
		if ( is_wp_error( $url ) ) {
			return $url;
		}
		$bio = '';
		if ( ! empty( $d['bio'] ) ) {
			$bio = (string) $d['bio'];
		} else {
			$b   = B44_AI::llm( B44_Prompts::bio( $d ) . "\n\nReturn JSON of the form {\"bio\": \"...\"}.", true, array(), 300 );
			$bio = is_array( $b ) ? ( isset( $b['bio'] ) ? (string) $b['bio'] : ( isset( $b['_raw'] ) ? (string) $b['_raw'] : '' ) ) : '';
		}
		return array( 'avatarUrl' => $url, 'bio' => trim( $bio ) );
	}

	private static function fn_tts( $body, $user ) {
		$text = isset( $body['text'] ) && is_string( $body['text'] ) ? trim( $body['text'] ) : '';
		if ( '' === $text ) {
			return new WP_Error( 'missing', 'text is required', array( 'status' => 400 ) );
		}
		$text = mb_substr( $text, 0, 2500 );
		return B44_AI::tts(
			$text,
			isset( $body['voice_preset'] ) ? (string) $body['voice_preset'] : '',
			isset( $body['gender'] ) ? (string) $body['gender'] : ''
		);
	}

	private static function fn_checkout( $body, $user ) {
		$plan = isset( $body['plan'] ) ? (string) $body['plan'] : '';
		$int  = isset( $body['interval'] ) && 'yearly' === $body['interval'] ? 'yearly' : 'monthly';
		return B44_Billing::checkout( $user, $plan, $int );
	}

	private static function fn_portal( $body, $user ) {
		$none = array( 'url' => null, 'plan' => null, 'status' => 'none', 'current_period_end' => null );
		if ( ! B44_Billing::configured() ) {
			return $none;
		}
		$r = B44_Billing::portal( $user );
		// No Stripe customer yet is a normal state for free users, not an error.
		return ( is_wp_error( $r ) && 'no_customer' === $r->get_error_code() ) ? $none : $r;
	}

	private static function fn_delete( $body, $user ) {
		if ( empty( $body['confirm'] ) ) {
			return new WP_Error( 'confirm', 'Confirmation required', array( 'status' => 400 ) );
		}
		B44_Billing::cancel_all( $user );
		B44_Data::purge_user_data( $user->ID );
		if ( B44_Settings::get( 'delete_wp_user' ) && ! user_can( $user, 'edit_posts' ) && ! is_super_admin( $user->ID ) ) {
			require_once ABSPATH . 'wp-admin/includes/user.php';
			wp_delete_user( $user->ID );
		}
		return array( 'success' => true );
	}

	/* ---------- Stripe webhook ---------- */

	public static function stripe_webhook( $req ) {
		$payload = $req->get_body();
		if ( ! B44_Billing::verify_signature( $payload, $req->get_header( 'stripe-signature' ) ) ) {
			return self::fail( 'Invalid signature', 400 );
		}
		$event = json_decode( $payload, true );
		if ( is_array( $event ) ) {
			B44_Billing::handle_event( $event );
		}
		return self::out( array( 'received' => true ) );
	}
}

/** Small helper: does the current user's plan fall short of $needed? */
class B44_Plan_Guard {
	public static function needs( $needed ) {
		$plan  = B44_Billing::get_plan( get_current_user_id() );
		$rank  = array( 'free' => 0, 'plus' => 1, 'pro' => 2 );
		return $rank[ $plan ] < $rank[ $needed ];
	}
}
