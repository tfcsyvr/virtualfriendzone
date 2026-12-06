<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Storage for the app's entities (replaces Base44 entities).
 *   AvatarProfile -> custom post type "b44_friend"
 *   MoodLog       -> custom post type "b44_moodlog"
 * Posts are private (not public, no front-end URLs); the owner is post_author.
 * Field values live in a single JSON post meta.
 */
class B44_Data {
	const META = '_b44_data';

	const ENTITIES = array(
		'AvatarProfile' => 'b44_friend',
		'MoodLog'       => 'b44_moodlog',
	);

	public static function register_post_types() {
		foreach ( self::ENTITIES as $type ) {
			register_post_type( $type, array(
				'public'              => false,
				'show_ui'             => false,
				'show_in_rest'        => false,
				'exclude_from_search' => true,
				'supports'            => array( 'author' ),
				'rewrite'             => false,
				'query_var'           => false,
				'can_export'          => true,
			) );
		}
		register_post_type( 'b44_upload', array(
			'public'       => false,
			'show_ui'      => false,
			'show_in_rest' => false,
			'supports'     => array( 'author' ),
			'rewrite'      => false,
			'query_var'    => false,
		) );
	}

	/* ---------- Schemas (mirror the Base44 entity definitions) ---------- */

	private static function enums() {
		return array(
			'AvatarProfile' => array(
				'gender'           => array( 'female', 'male', 'non-binary' ),
				'personality'      => array( 'cheerful', 'calm', 'witty', 'adventurous', 'wise', 'playful' ),
				'avatar_style'     => array( 'anime', 'realistic', 'cartoon', 'pixel_art', 'watercolor', 'cyberpunk' ),
				'mood'             => array( 'happy', 'excited', 'thoughtful', 'relaxed', 'energetic' ),
				'color_theme'      => array( 'purple', 'blue', 'pink', 'green', 'orange' ),
				'voice_preference' => array( 'female_soft', 'female_bright', 'female_warm', 'male_deep', 'male_friendly', 'male_energetic', 'neutral' ),
			),
			'MoodLog'       => array(
				'user_mood' => array( 'awful', 'bad', 'okay', 'good', 'great' ),
			),
		);
	}

	private static function fields( $entity ) {
		if ( 'MoodLog' === $entity ) {
			return array( 'profile_id', 'user_mood', 'user_mood_score', 'friend_mood', 'note', 'log_date', 'description' );
		}
		return array(
			'friend_name', 'gender', 'personality', 'personalities', 'traits', 'interests', 'avatar_style', 'avatar_url',
			'bio', 'mood', 'chat_history', 'archived_chats', 'color_theme', 'appearance', 'voice_preference', 'tts_enabled',
		);
	}

	/** Recursively sanitise decoded JSON: strip tags from strings, cap sizes and depth. */
	public static function clean( $value, $depth = 0 ) {
		if ( $depth > 6 ) {
			return null;
		}
		if ( is_string( $value ) ) {
			return mb_substr( wp_strip_all_tags( $value, false ), 0, 4000 );
		}
		if ( is_int( $value ) || is_float( $value ) || is_bool( $value ) || null === $value ) {
			return $value;
		}
		if ( is_array( $value ) ) {
			$out = array();
			$i   = 0;
			foreach ( $value as $k => $v ) {
				if ( ++$i > 600 ) {
					break;
				}
				$key = is_int( $k ) ? $k : sanitize_key( (string) $k );
				if ( '' === (string) $key && ! is_int( $k ) ) {
					continue;
				}
				$out[ $key ] = self::clean( $v, $depth + 1 );
			}
			return $out;
		}
		return null;
	}

	private static function clean_messages( $list ) {
		$out = array();
		if ( ! is_array( $list ) ) {
			return $out;
		}
		foreach ( $list as $m ) {
			if ( ! is_array( $m ) || ! isset( $m['message'] ) || ! is_string( $m['message'] ) ) {
				continue;
			}
			$role  = ( isset( $m['role'] ) && 'user' === $m['role'] ) ? 'user' : 'assistant';
			$entry = array(
				'role'      => $role,
				'message'   => mb_substr( wp_strip_all_tags( $m['message'], false ), 0, 4000 ),
				'timestamp' => isset( $m['timestamp'] ) ? sanitize_text_field( (string) $m['timestamp'] ) : gmdate( 'c' ),
			);
			$out[] = $entry;
		}
		return $out;
	}

	private static function sanitize_avatar_url( $url ) {
		$url = esc_url_raw( (string) $url );
		if ( '' === $url ) {
			return '';
		}
		$uploads = wp_get_upload_dir();
		// Only media from this site's own uploads. Imported Base44 avatars are copied there by the importer.
		return 0 === strpos( $url, $uploads['baseurl'] ) ? $url : '';
	}

	/** Validate + normalise client input against the entity schema. Unknown fields are dropped. */
	public static function sanitize_input( $entity, $input, $existing = array(), $user_id = 0 ) {
		$out   = is_array( $existing ) ? $existing : array();
		$enums = self::enums();
		$enum  = isset( $enums[ $entity ] ) ? $enums[ $entity ] : array();
		foreach ( self::fields( $entity ) as $f ) {
			if ( ! is_array( $input ) || ! array_key_exists( $f, $input ) ) {
				continue;
			}
			$v = $input[ $f ];
			if ( isset( $enum[ $f ] ) ) {
				if ( in_array( $v, $enum[ $f ], true ) ) {
					$out[ $f ] = $v;
				}
				continue;
			}
			switch ( $f ) {
				case 'friend_name':
					$out[ $f ] = mb_substr( sanitize_text_field( (string) $v ), 0, 60 );
					break;
				case 'bio':
				case 'note':
				case 'description':
					$out[ $f ] = mb_substr( sanitize_textarea_field( (string) $v ), 0, 1000 );
					break;
				case 'friend_mood':
				case 'profile_id':
				case 'log_date':
					$out[ $f ] = mb_substr( sanitize_text_field( (string) $v ), 0, 64 );
					break;
				case 'user_mood_score':
					$out[ $f ] = max( 1, min( 5, (float) $v ) );
					break;
				case 'tts_enabled':
					$out[ $f ] = (bool) $v;
					break;
				case 'avatar_url':
					$out[ $f ] = self::sanitize_avatar_url( $v );
					break;
				case 'personalities':
					$list      = is_array( $v ) ? array_values( array_intersect( $v, $enums['AvatarProfile']['personality'] ) ) : array();
					$out[ $f ] = array_slice( $list, 0, 3 );
					break;
				case 'interests':
					$list      = is_array( $v ) ? array_map( function ( $i ) {
						return mb_substr( sanitize_text_field( (string) $i ), 0, 40 );
					}, array_slice( array_values( $v ), 0, 12 ) ) : array();
					$out[ $f ] = $list;
					break;
				case 'chat_history':
					$out[ $f ] = array_slice( self::clean_messages( $v ), -500 );
					break;
				case 'archived_chats':
					$out[ $f ] = array_slice( (array) self::clean( $v ), -50 );
					break;
				default: // traits, appearance
					$out[ $f ] = self::clean( $v );
			}
		}
		if ( 'MoodLog' === $entity && isset( $out['profile_id'] ) && $user_id ) {
			// A mood log may only point at one of the caller's own friends.
			$p = self::get_owned( 'AvatarProfile', $out['profile_id'], $user_id );
			if ( ! $p ) {
				return new WP_Error( 'bad_profile', 'Unknown friend.' );
			}
		}
		if ( 'AvatarProfile' === $entity && ! empty( $out['personality'] ) && empty( $out['personalities'] ) ) {
			$out['personalities'] = array( $out['personality'] );
		}
		return $out;
	}

	/* ---------- CRUD ---------- */

	public static function to_record( $post ) {
		$data = json_decode( (string) get_post_meta( $post->ID, self::META, true ), true );
		$data = is_array( $data ) ? $data : array();
		$user = get_userdata( $post->post_author );
		return array_merge( $data, array(
			'id'            => (string) $post->ID,
			'created_date'  => mysql2date( 'c', $post->post_date_gmt, false ),
			'updated_date'  => mysql2date( 'c', $post->post_modified_gmt, false ),
			'created_by'    => $user ? $user->user_email : '',
			'created_by_id' => (string) $post->post_author,
		) );
	}

	public static function list_for_user( $entity, $user_id ) {
		$type  = self::ENTITIES[ $entity ];
		$posts = get_posts( array(
			'post_type'              => $type,
			'post_status'            => 'any',
			'author'                 => $user_id,
			'posts_per_page'         => 'MoodLog' === $entity ? 1000 : 200,
			'orderby'                => 'date',
			'order'                  => 'DESC',
			'no_found_rows'          => true,
			'update_post_term_cache' => false,
		) );
		return array_map( array( __CLASS__, 'to_record' ), $posts );
	}

	public static function count_for_user( $entity, $user_id ) {
		return count( get_posts( array(
			'post_type'      => self::ENTITIES[ $entity ],
			'post_status'    => 'any',
			'author'         => $user_id,
			'fields'         => 'ids',
			'posts_per_page' => 500,
			'no_found_rows'  => true,
		) ) );
	}

	/** Returns the WP_Post only if it exists, is of this entity type, and belongs to $user_id. */
	public static function get_owned_post( $entity, $id, $user_id ) {
		$id = absint( $id );
		if ( ! $id || ! isset( self::ENTITIES[ $entity ] ) ) {
			return null;
		}
		$post = get_post( $id );
		if ( ! $post || self::ENTITIES[ $entity ] !== $post->post_type || (int) $post->post_author !== (int) $user_id ) {
			return null;
		}
		return $post;
	}

	public static function get_owned( $entity, $id, $user_id ) {
		$post = self::get_owned_post( $entity, $id, $user_id );
		return $post ? self::to_record( $post ) : null;
	}

	private static function store( $post_id, $data ) {
		$json = wp_json_encode( $data, JSON_UNESCAPED_UNICODE );
		if ( false === $json || strlen( $json ) > 2 * MB_IN_BYTES ) {
			return new WP_Error( 'too_large', 'This record is too large to save.' );
		}
		update_post_meta( $post_id, self::META, wp_slash( $json ) );
		return true;
	}

	public static function create( $entity, $input, $user_id ) {
		$data = self::sanitize_input( $entity, $input, array(), $user_id );
		if ( is_wp_error( $data ) ) {
			return $data;
		}
		if ( 'AvatarProfile' === $entity ) {
			foreach ( array( 'friend_name', 'personality', 'avatar_style' ) as $req ) {
				if ( empty( $data[ $req ] ) ) {
					return new WP_Error( 'missing_field', $req . ' is required.' );
				}
			}
			$data = array_merge( array( 'mood' => 'happy', 'chat_history' => array() ), $data );
		} elseif ( empty( $data['profile_id'] ) || empty( $data['user_mood'] ) || empty( $data['log_date'] ) ) {
			return new WP_Error( 'missing_field', 'profile_id, user_mood and log_date are required.' );
		}
		$post_id = wp_insert_post( array(
			'post_type'   => self::ENTITIES[ $entity ],
			'post_status' => 'publish',
			'post_author' => $user_id,
			'post_title'  => 'AvatarProfile' === $entity ? ( isset( $data['friend_name'] ) ? $data['friend_name'] : 'friend' ) : 'mood ' . $data['log_date'],
		), true );
		if ( is_wp_error( $post_id ) ) {
			return $post_id;
		}
		$saved = self::store( $post_id, $data );
		if ( is_wp_error( $saved ) ) {
			wp_delete_post( $post_id, true );
			return $saved;
		}
		return self::to_record( get_post( $post_id ) );
	}

	public static function update( $entity, $id, $input, $user_id ) {
		$post = self::get_owned_post( $entity, $id, $user_id );
		if ( ! $post ) {
			return new WP_Error( 'not_found', 'Not found.' );
		}
		$existing = json_decode( (string) get_post_meta( $post->ID, self::META, true ), true );
		$data     = self::sanitize_input( $entity, $input, is_array( $existing ) ? $existing : array(), $user_id );
		if ( is_wp_error( $data ) ) {
			return $data;
		}
		$saved = self::store( $post->ID, $data );
		if ( is_wp_error( $saved ) ) {
			return $saved;
		}
		wp_update_post( array( 'ID' => $post->ID ) ); // bump modified date
		return self::to_record( get_post( $post->ID ) );
	}

	public static function delete( $entity, $id, $user_id ) {
		$post = self::get_owned_post( $entity, $id, $user_id );
		if ( ! $post ) {
			return new WP_Error( 'not_found', 'Not found.' );
		}
		wp_delete_post( $post->ID, true );
		return true;
	}

	/** Remove everything the plugin stores for a user (account deletion / GDPR erase). */
	public static function purge_user_data( $user_id ) {
		$user_id = absint( $user_id );
		foreach ( array( 'b44_friend', 'b44_moodlog', 'b44_upload' ) as $type ) {
			$ids = get_posts( array(
				'post_type'      => $type,
				'post_status'    => 'any',
				'author'         => $user_id,
				'fields'         => 'ids',
				'posts_per_page' => -1,
				'no_found_rows'  => true,
			) );
			foreach ( $ids as $pid ) {
				if ( 'b44_upload' === $type ) {
					B44_Files::delete_upload_post( $pid );
				} else {
					wp_delete_post( $pid, true );
				}
			}
		}
		foreach ( array( 'b44_profile', 'b44_plan', 'b44_plan_status', 'b44_period_end', 'b44_plan_checked', 'b44_stripe_customer' ) as $key ) {
			delete_user_meta( $user_id, $key );
		}
	}

	/* ---------- Account profile (Settings page fields) ---------- */

	const PROFILE_KEYS = array( 'display_name', 'bio', 'location', 'website', 'twitter', 'instagram', 'linkedin' );

	public static function get_profile( $user_id ) {
		$p = get_user_meta( $user_id, 'b44_profile', true );
		return is_array( $p ) ? $p : array();
	}

	public static function update_profile( $user_id, $input ) {
		$p = self::get_profile( $user_id );
		foreach ( self::PROFILE_KEYS as $k ) {
			if ( ! is_array( $input ) || ! array_key_exists( $k, $input ) ) {
				continue;
			}
			$v        = (string) $input[ $k ];
			$p[ $k ]  = ( 'website' === $k ) ? esc_url_raw( $v ) : ( 'bio' === $k ? sanitize_textarea_field( $v ) : sanitize_text_field( $v ) );
			$p[ $k ]  = mb_substr( $p[ $k ], 0, 'bio' === $k ? 1000 : 200 );
		}
		update_user_meta( $user_id, 'b44_profile', $p );
		return $p;
	}

	public static function user_payload( $user ) {
		$full = trim( $user->first_name . ' ' . $user->last_name );
		if ( '' === $full ) {
			$full = $user->display_name;
		}
		return array_merge(
			array(
				'id'        => (string) $user->ID,
				'email'     => $user->user_email,
				'full_name' => $full,
				'role'      => user_can( $user, 'manage_options' ) ? 'admin' : 'user',
				'plan'      => B44_Billing::get_plan( $user->ID ),
			),
			self::get_profile( $user->ID )
		);
	}
}
