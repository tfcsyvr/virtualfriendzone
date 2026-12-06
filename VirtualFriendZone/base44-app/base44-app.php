<?php
/**
 * Plugin Name:       Virtual Friend Zone (Base44 migration)
 * Description:       Runs the Virtual Friend Zone React app natively inside WordPress with no Base44 dependency. Place it on any page with the [base44_app] shortcode.
 * Version:           1.0.0
 * Requires at least: 6.0
 * Requires PHP:      7.4
 * License:           GPL-2.0-or-later
 * Text Domain:       base44-app
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'B44_VERSION', '1.0.0' );
define( 'B44_FILE', __FILE__ );
define( 'B44_DIR', plugin_dir_path( __FILE__ ) );
define( 'B44_URL', plugin_dir_url( __FILE__ ) );

require_once B44_DIR . 'includes/class-b44-settings.php';
require_once B44_DIR . 'includes/class-b44-data.php';
require_once B44_DIR . 'includes/class-b44-files.php';
require_once B44_DIR . 'includes/class-b44-billing.php';
require_once B44_DIR . 'includes/class-b44-prompts.php';
require_once B44_DIR . 'includes/class-b44-ai.php';
require_once B44_DIR . 'includes/class-b44-rest.php';
require_once B44_DIR . 'includes/class-b44-import.php';
require_once B44_DIR . 'includes/class-b44-frontend.php';

add_action( 'init', array( 'B44_Data', 'register_post_types' ) );
add_action( 'rest_api_init', array( 'B44_Rest', 'register_routes' ) );
add_filter( 'rest_post_dispatch', array( 'B44_Rest', 'no_store_headers' ), 10, 3 );
add_action( 'admin_menu', array( 'B44_Settings', 'add_menu' ) );
add_action( 'admin_init', array( 'B44_Settings', 'register' ) );
add_action( 'admin_post_b44_import', array( 'B44_Import', 'handle' ) );
add_action( 'delete_user', array( 'B44_Data', 'purge_user_data' ) );
add_action( 'b44_daily_cleanup', array( 'B44_Files', 'cleanup_old_uploads' ) );
add_action( 'template_redirect', array( 'B44_Frontend', 'maybe_nocache' ) );
add_action( 'wp_enqueue_scripts', array( 'B44_Frontend', 'maybe_enqueue' ) );
add_shortcode( 'base44_app', array( 'B44_Frontend', 'shortcode' ) );
add_filter( 'plugin_action_links_' . plugin_basename( __FILE__ ), array( 'B44_Settings', 'action_links' ) );

register_activation_hook( __FILE__, function () {
	B44_Data::register_post_types();
	B44_Files::ensure_private_dir();
	if ( ! wp_next_scheduled( 'b44_daily_cleanup' ) ) {
		wp_schedule_event( time() + HOUR_IN_SECONDS, 'daily', 'b44_daily_cleanup' );
	}
} );

register_deactivation_hook( __FILE__, function () {
	wp_clear_scheduled_hook( 'b44_daily_cleanup' );
} );
