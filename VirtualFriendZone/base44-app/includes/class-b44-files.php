<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Private photo storage (replaces Base44 UploadPrivateFile / signed URLs).
 * Files live in wp-content/uploads/b44-private, are blocked from direct web
 * access, and are only ever read by PHP on behalf of their owner.
 */
class B44_Files {
	const MAX_BYTES = 8388608; // 8 MB
	const MAX_LIVE  = 12;      // uploads kept per user at once

	public static function private_dir() {
		$u = wp_get_upload_dir();
		return trailingslashit( $u['basedir'] ) . 'b44-private';
	}

	public static function ensure_private_dir() {
		$dir = self::private_dir();
		if ( ! is_dir( $dir ) ) {
			wp_mkdir_p( $dir );
		}
		if ( is_dir( $dir ) ) {
			if ( ! file_exists( $dir . '/.htaccess' ) ) {
				file_put_contents( $dir . '/.htaccess', "# Private files: no direct access\n<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nOrder deny,allow\nDeny from all\n</IfModule>\n" );
			}
			if ( ! file_exists( $dir . '/index.php' ) ) {
				file_put_contents( $dir . '/index.php', "<?php // Silence is golden.\n" );
			}
		}
		return $dir;
	}

	public static function handle_upload( $user_id, $file, $file_type ) {
		if ( empty( $file ) || ! isset( $file['tmp_name'], $file['error'] ) || UPLOAD_ERR_OK !== (int) $file['error'] || ! is_uploaded_file( $file['tmp_name'] ) ) {
			return new WP_Error( 'upload_failed', 'The upload failed.' );
		}
		if ( (int) $file['size'] > self::MAX_BYTES ) {
			return new WP_Error( 'too_large', 'That file is too large (max 8 MB).' );
		}
		$mimes = array( 'jpg|jpeg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp', 'gif' => 'image/gif' );
		$check = wp_check_filetype_and_ext( $file['tmp_name'], $file['name'], $mimes );
		if ( empty( $check['ext'] ) || empty( $check['type'] ) || ! @getimagesize( $file['tmp_name'] ) ) { // phpcs:ignore
			return new WP_Error( 'bad_type', 'Only JPEG, PNG, WebP or GIF images are accepted.' );
		}
		$live = get_posts( array( 'post_type' => 'b44_upload', 'post_status' => 'any', 'author' => $user_id, 'fields' => 'ids', 'posts_per_page' => self::MAX_LIVE + 1, 'no_found_rows' => true ) );
		if ( count( $live ) >= self::MAX_LIVE ) {
			return new WP_Error( 'limit', 'Too many uploads. Remove one first.' );
		}
		$dir  = self::ensure_private_dir();
		$name = bin2hex( random_bytes( 16 ) ) . '.' . $check['ext'];
		if ( ! move_uploaded_file( $file['tmp_name'], $dir . '/' . $name ) ) {
			return new WP_Error( 'upload_failed', 'Could not store the file.' );
		}
		$uri     = 'b44file:' . bin2hex( random_bytes( 16 ) );
		$post_id = wp_insert_post( array( 'post_type' => 'b44_upload', 'post_status' => 'publish', 'post_author' => $user_id, 'post_title' => 'upload' ), true );
		if ( is_wp_error( $post_id ) ) {
			@unlink( $dir . '/' . $name ); // phpcs:ignore
			return $post_id;
		}
		update_post_meta( $post_id, '_b44_file', $name );
		update_post_meta( $post_id, '_b44_uri', $uri );
		update_post_meta( $post_id, '_b44_mime', $check['type'] );
		update_post_meta( $post_id, '_b44_kind', 'video' === $file_type ? 'video' : 'image' );
		return array( 'id' => (string) $post_id, 'file_uri' => $uri, 'file_type' => 'video' === $file_type ? 'video' : 'image' );
	}

	private static function find( $uri, $user_id ) {
		if ( ! is_string( $uri ) || 0 !== strpos( $uri, 'b44file:' ) ) {
			return null;
		}
		$ids = get_posts( array(
			'post_type'      => 'b44_upload',
			'post_status'    => 'any',
			'author'         => $user_id,
			'meta_key'       => '_b44_uri', // phpcs:ignore
			'meta_value'     => $uri,       // phpcs:ignore
			'fields'         => 'ids',
			'posts_per_page' => 1,
			'no_found_rows'  => true,
		) );
		return $ids ? (int) $ids[0] : null;
	}

	/** True only if every URI belongs to the user. */
	public static function all_owned( $uris, $user_id ) {
		foreach ( $uris as $u ) {
			if ( ! self::find( $u, $user_id ) ) {
				return false;
			}
		}
		return true;
	}

	/** Returns array( mime, bytes ) resized for the AI providers, or null. */
	public static function read_for_ai( $uri, $user_id ) {
		$pid = self::find( $uri, $user_id );
		if ( ! $pid ) {
			return null;
		}
		$path = self::private_dir() . '/' . basename( (string) get_post_meta( $pid, '_b44_file', true ) );
		if ( ! is_readable( $path ) ) {
			return null;
		}
		$editor = wp_get_image_editor( $path );
		if ( ! is_wp_error( $editor ) ) {
			$editor->resize( 1280, 1280, false );
			$editor->set_quality( 85 );
			$tmp   = wp_tempnam( 'b44' );
			$saved = $editor->save( $tmp, 'image/jpeg' );
			if ( ! is_wp_error( $saved ) && ! empty( $saved['path'] ) ) {
				$bytes = file_get_contents( $saved['path'] );
				@unlink( $saved['path'] ); // phpcs:ignore
				@unlink( $tmp );           // phpcs:ignore
				if ( $bytes ) {
					return array( 'image/jpeg', $bytes );
				}
			}
		}
		$bytes = file_get_contents( $path );
		if ( strlen( $bytes ) > 4500000 ) {
			return null;
		}
		return array( (string) get_post_meta( $pid, '_b44_mime', true ), $bytes );
	}

	public static function delete_upload_post( $pid ) {
		$name = basename( (string) get_post_meta( $pid, '_b44_file', true ) );
		if ( $name ) {
			@unlink( self::private_dir() . '/' . $name ); // phpcs:ignore
		}
		wp_delete_post( $pid, true );
	}

	public static function delete_for_user( $post_id, $user_id ) {
		$p = get_post( absint( $post_id ) );
		if ( ! $p || 'b44_upload' !== $p->post_type || (int) $p->post_author !== (int) $user_id ) {
			return new WP_Error( 'not_found', 'Not found.' );
		}
		self::delete_upload_post( $p->ID );
		return true;
	}

	public static function cleanup_old_uploads() {
		$days = max( 1, (int) B44_Settings::get( 'upload_retention_days' ) );
		$ids  = get_posts( array(
			'post_type'      => 'b44_upload',
			'post_status'    => 'any',
			'date_query'     => array( array( 'before' => $days . ' days ago' ) ),
			'fields'         => 'ids',
			'posts_per_page' => 200,
			'no_found_rows'  => true,
		) );
		foreach ( $ids as $pid ) {
			self::delete_upload_post( $pid );
		}
	}

	/** Save a generated avatar into the Media Library (public: shown in <img>). Returns URL or WP_Error. */
	public static function save_avatar( $bytes, $user_id ) {
		require_once ABSPATH . 'wp-admin/includes/image.php';
		$info = @getimagesizefromstring( $bytes ); // phpcs:ignore
		if ( ! $info ) {
			return new WP_Error( 'bad_image', 'The image provider returned invalid data.' );
		}
		$ext    = image_type_to_extension( $info[2], false );
		$ext    = 'jpeg' === $ext ? 'jpg' : $ext;
		$upload = wp_upload_bits( 'friend-avatar-' . $user_id . '-' . wp_generate_password( 8, false ) . '.' . $ext, null, $bytes );
		if ( ! empty( $upload['error'] ) ) {
			return new WP_Error( 'save_failed', 'Could not save the avatar.' );
		}
		$att = wp_insert_attachment( array(
			'post_mime_type' => $info['mime'],
			'post_title'     => 'Friend avatar',
			'post_status'    => 'inherit',
			'post_author'    => $user_id,
		), $upload['file'] );
		if ( ! is_wp_error( $att ) ) {
			wp_update_attachment_metadata( $att, wp_generate_attachment_metadata( $att, $upload['file'] ) );
		}
		return $upload['url'];
	}
}
