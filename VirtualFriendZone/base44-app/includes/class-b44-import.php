<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** One-off import of AvatarProfile / MoodLog JSON exported from Base44. */
class B44_Import {

	private static function read_json( $field ) {
		if ( empty( $_FILES[ $field ]['tmp_name'] ) || UPLOAD_ERR_OK !== (int) $_FILES[ $field ]['error'] ) { // phpcs:ignore
			return null;
		}
		$data = json_decode( (string) file_get_contents( $_FILES[ $field ]['tmp_name'] ), true ); // phpcs:ignore
		if ( isset( $data['items'] ) && is_array( $data['items'] ) ) {
			$data = $data['items'];
		}
		return is_array( $data ) ? $data : null;
	}

	/** Copy a remote avatar into the Media Library. Returns the local URL or ''. */
	private static function localise_avatar( $url, $user_id ) {
		$uploads = wp_get_upload_dir();
		if ( ! $url || 0 === strpos( $url, $uploads['baseurl'] ) ) {
			return (string) $url;
		}
		if ( ! wp_http_validate_url( $url ) ) {
			return '';
		}
		$res = wp_safe_remote_get( $url, array( 'timeout' => 20, 'limit_response_size' => 8 * MB_IN_BYTES ) );
		if ( is_wp_error( $res ) || 200 !== wp_remote_retrieve_response_code( $res ) ) {
			return '';
		}
		$saved = B44_Files::save_avatar( wp_remote_retrieve_body( $res ), $user_id );
		return is_wp_error( $saved ) ? '' : $saved;
	}

	public static function handle() {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( 'Forbidden', 403 );
		}
		check_admin_referer( 'b44_import' );
		@set_time_limit( 300 ); // phpcs:ignore

		$report = array( 'profiles' => 0, 'logs' => 0, 'skipped_user' => 0, 'avatars_missing' => 0, 'errors' => 0 );
		$map    = array();

		foreach ( (array) self::read_json( 'profiles' ) as $row ) {
			if ( ! is_array( $row ) || empty( $row['created_by'] ) ) {
				$report['errors']++;
				continue;
			}
			$user = get_user_by( 'email', sanitize_email( $row['created_by'] ) );
			if ( ! $user ) {
				$report['skipped_user']++;
				continue;
			}
			if ( ! empty( $row['id'] ) ) {
				$existing = get_posts( array( 'post_type' => 'b44_friend', 'post_status' => 'any', 'meta_key' => '_b44_old_id', 'meta_value' => (string) $row['id'], 'fields' => 'ids', 'posts_per_page' => 1 ) ); // phpcs:ignore
				if ( $existing ) {
					$map[ (string) $row['id'] ] = (string) $existing[0];
					continue; // already imported
				}
			}
			if ( ! empty( $row['avatar_url'] ) ) {
				$row['avatar_url'] = self::localise_avatar( $row['avatar_url'], $user->ID );
				if ( '' === $row['avatar_url'] ) {
					$report['avatars_missing']++;
				}
			}
			$rec = B44_Data::create( 'AvatarProfile', $row, $user->ID );
			if ( is_wp_error( $rec ) ) {
				$report['errors']++;
				continue;
			}
			if ( ! empty( $row['id'] ) ) {
				update_post_meta( $rec['id'], '_b44_old_id', (string) $row['id'] );
				$map[ (string) $row['id'] ] = $rec['id'];
			}
			if ( ! empty( $row['created_date'] ) && strtotime( $row['created_date'] ) ) {
				wp_update_post( array( 'ID' => $rec['id'], 'post_date_gmt' => gmdate( 'Y-m-d H:i:s', strtotime( $row['created_date'] ) ), 'post_date' => get_date_from_gmt( gmdate( 'Y-m-d H:i:s', strtotime( $row['created_date'] ) ) ) ) );
			}
			$report['profiles']++;
		}

		foreach ( (array) self::read_json( 'moodlogs' ) as $row ) {
			if ( ! is_array( $row ) || empty( $row['created_by'] ) || empty( $row['profile_id'] ) ) {
				$report['errors']++;
				continue;
			}
			$user = get_user_by( 'email', sanitize_email( $row['created_by'] ) );
			if ( ! $user ) {
				$report['skipped_user']++;
				continue;
			}
			$old = (string) $row['profile_id'];
			if ( ! isset( $map[ $old ] ) ) {
				$found = get_posts( array( 'post_type' => 'b44_friend', 'post_status' => 'any', 'meta_key' => '_b44_old_id', 'meta_value' => $old, 'fields' => 'ids', 'posts_per_page' => 1 ) ); // phpcs:ignore
				if ( $found ) {
					$map[ $old ] = (string) $found[0];
				}
			}
			if ( ! isset( $map[ $old ] ) ) {
				$report['errors']++;
				continue;
			}
			$row['profile_id'] = $map[ $old ];
			$rec               = B44_Data::create( 'MoodLog', $row, $user->ID );
			is_wp_error( $rec ) ? $report['errors']++ : $report['logs']++;
		}

		set_transient( 'b44_import_report_' . get_current_user_id(), sprintf(
			'Imported %d friends and %d mood logs. Skipped %d records with no matching WordPress user, %d avatars could not be copied, %d records failed.',
			$report['profiles'], $report['logs'], $report['skipped_user'], $report['avatars_missing'], $report['errors']
		), 300 );
		wp_safe_redirect( admin_url( 'options-general.php?page=base44-app&b44_imported=1' ) );
		exit;
	}
}
