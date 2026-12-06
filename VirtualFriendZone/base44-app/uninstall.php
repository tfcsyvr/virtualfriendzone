<?php
if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}
$settings = get_option( 'b44_settings', array() );
if ( ! empty( $settings['delete_data_uninstall'] ) ) {
	foreach ( array( 'b44_friend', 'b44_moodlog', 'b44_upload' ) as $type ) {
		$ids = get_posts( array( 'post_type' => $type, 'post_status' => 'any', 'fields' => 'ids', 'posts_per_page' => -1 ) );
		foreach ( $ids as $id ) {
			if ( 'b44_upload' === $type ) {
				$f = get_post_meta( $id, '_b44_file', true );
				$u = wp_get_upload_dir();
				if ( $f ) {
					@unlink( trailingslashit( $u['basedir'] ) . 'b44-private/' . basename( $f ) ); // phpcs:ignore
				}
			}
			wp_delete_post( $id, true );
		}
	}
}
delete_option( 'b44_settings' );
delete_option( 'b44_app_url' );
wp_clear_scheduled_hook( 'b44_daily_cleanup' );
