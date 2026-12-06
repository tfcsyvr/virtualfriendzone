<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Plugin settings (Settings > Virtual Friend Zone).
 *
 * Every value can also be defined as a constant in wp-config.php, which then
 * wins over the stored option. Constant name = "B44_" + upper-cased key, e.g.
 * define( 'B44_STRIPE_SECRET', 'sk_live_...' );  Recommended for secret keys.
 */
class B44_Settings {
	const OPTION = 'b44_settings';

	/** Keys whose stored value is never printed back into the form. */
	const SECRETS = array( 'anthropic_key', 'openai_key', 'elevenlabs_key', 'stripe_secret', 'stripe_webhook_secret' );

	public static function defaults() {
		return array(
			'llm_provider'          => 'anthropic',
			'llm_model'             => 'claude-haiku-5-5',
			'openai_model'          => 'gpt-4o-mini',
			'anthropic_key'         => '',
			'openai_key'            => '',
			'image_model'           => 'gpt-image-1',
			'image_quality'         => 'medium',
			'elevenlabs_key'        => '',
			'stripe_secret'         => '',
			'stripe_webhook_secret' => '',
			// Price IDs carried over from the original Base44 app.
			'price_plus_monthly'    => 'price_1UhmWQQ3wLTvgcasSa1qRD1D',
			'price_plus_yearly'     => 'price_1UhmWRQ3wLTvgcas3FvSFmIj',
			'price_pro_monthly'     => 'price_1UhmWRQ3wLTvgcas8i0tBhrL',
			'price_pro_yearly'      => 'price_1UhmWRQ3wLTvgcasKzhkbhJd',
			'product_map'           => "prod_VjF0rfaFIrBBj8=plus\nprod_VjF06gqoff0Cxq=pro\nprod_VUSYFSWuFrZDSj=plus\nprod_VfHEpOhao3HS63=pro",
			'bypass_emails'         => '',
			'rate_per_minute'       => 20,
			'daily_cap'             => 400,
			'upload_retention_days' => 7,
			'delete_wp_user'        => 1,
			'delete_data_uninstall' => 0,
			'app_url'               => '',
		);
	}

	public static function get( $key ) {
		$const = 'B44_' . strtoupper( $key );
		if ( defined( $const ) ) {
			return constant( $const );
		}
		$stored   = get_option( self::OPTION, array() );
		$defaults = self::defaults();
		if ( is_array( $stored ) && array_key_exists( $key, $stored ) && '' !== $stored[ $key ] ) {
			return $stored[ $key ];
		}
		return isset( $defaults[ $key ] ) ? $defaults[ $key ] : '';
	}

	public static function is_set( $key ) {
		return '' !== (string) self::get( $key );
	}

	public static function add_menu() {
		add_options_page( 'Virtual Friend Zone', 'Virtual Friend Zone', 'manage_options', 'base44-app', array( __CLASS__, 'render' ) );
	}

	public static function action_links( $links ) {
		array_unshift( $links, '<a href="' . esc_url( admin_url( 'options-general.php?page=base44-app' ) ) . '">Settings</a>' );
		return $links;
	}

	public static function register() {
		register_setting( 'b44_settings_group', self::OPTION, array( 'sanitize_callback' => array( __CLASS__, 'sanitize' ) ) );
	}

	public static function sanitize( $input ) {
		$old      = get_option( self::OPTION, array() );
		$old      = is_array( $old ) ? $old : array();
		$defaults = self::defaults();
		$out      = array();
		foreach ( $defaults as $key => $default ) {
			$raw = isset( $input[ $key ] ) ? $input[ $key ] : null;
			if ( in_array( $key, self::SECRETS, true ) ) {
				// Blank = keep the stored secret. "-" = clear it.
				$raw = is_string( $raw ) ? trim( $raw ) : '';
				if ( '' === $raw ) {
					$out[ $key ] = isset( $old[ $key ] ) ? $old[ $key ] : '';
				} elseif ( '-' === $raw ) {
					$out[ $key ] = '';
				} else {
					$out[ $key ] = sanitize_text_field( $raw );
				}
				continue;
			}
			switch ( $key ) {
				case 'llm_provider':
					$out[ $key ] = in_array( $raw, array( 'anthropic', 'openai' ), true ) ? $raw : 'anthropic';
					break;
				case 'image_quality':
					$out[ $key ] = in_array( $raw, array( 'low', 'medium', 'high' ), true ) ? $raw : 'medium';
					break;
				case 'rate_per_minute':
				case 'daily_cap':
				case 'upload_retention_days':
					$out[ $key ] = max( 1, absint( $raw ) );
					break;
				case 'delete_wp_user':
				case 'delete_data_uninstall':
					$out[ $key ] = empty( $raw ) ? 0 : 1;
					break;
				case 'product_map':
				case 'bypass_emails':
					$out[ $key ] = sanitize_textarea_field( (string) $raw );
					break;
				case 'app_url':
					$out[ $key ] = esc_url_raw( (string) $raw );
					break;
				default:
					$out[ $key ] = sanitize_text_field( (string) $raw );
			}
		}
		return $out;
	}

	private static function field( $key, $label, $type = 'text', $help = '' ) {
		$opts  = get_option( self::OPTION, array() );
		$name  = self::OPTION . '[' . $key . ']';
		$const = defined( 'B44_' . strtoupper( $key ) );
		echo '<tr><th scope="row"><label for="b44_' . esc_attr( $key ) . '">' . esc_html( $label ) . '</label></th><td>';
		if ( $const ) {
			echo '<em>Set in wp-config.php (B44_' . esc_html( strtoupper( $key ) ) . ').</em>';
		} elseif ( in_array( $key, self::SECRETS, true ) ) {
			$has = ! empty( $opts[ $key ] );
			echo '<input type="password" autocomplete="new-password" class="regular-text" id="b44_' . esc_attr( $key ) . '" name="' . esc_attr( $name ) . '" value="" placeholder="' . ( $has ? 'Saved. Leave blank to keep, or enter "-" to remove' : 'Not set' ) . '">';
		} elseif ( 'textarea' === $type ) {
			$val = isset( $opts[ $key ] ) && '' !== $opts[ $key ] ? $opts[ $key ] : self::get( $key );
			echo '<textarea class="large-text code" rows="4" id="b44_' . esc_attr( $key ) . '" name="' . esc_attr( $name ) . '">' . esc_textarea( $val ) . '</textarea>';
		} elseif ( 'checkbox' === $type ) {
			echo '<label><input type="checkbox" id="b44_' . esc_attr( $key ) . '" name="' . esc_attr( $name ) . '" value="1" ' . checked( (int) self::get( $key ), 1, false ) . '> Enabled</label>';
		} elseif ( is_array( $type ) ) {
			echo '<select id="b44_' . esc_attr( $key ) . '" name="' . esc_attr( $name ) . '">';
			foreach ( $type as $v => $l ) {
				echo '<option value="' . esc_attr( $v ) . '" ' . selected( self::get( $key ), $v, false ) . '>' . esc_html( $l ) . '</option>';
			}
			echo '</select>';
		} else {
			echo '<input type="' . ( 'number' === $type ? 'number' : 'text' ) . '" class="regular-text" id="b44_' . esc_attr( $key ) . '" name="' . esc_attr( $name ) . '" value="' . esc_attr( self::get( $key ) ) . '">';
		}
		if ( $help ) {
			echo '<p class="description">' . wp_kses_post( $help ) . '</p>';
		}
		echo '</td></tr>';
	}

	private static function status( $label, $ok ) {
		echo '<li>' . ( $ok ? '&#9989;' : '&#10060;' ) . ' ' . esc_html( $label ) . '</li>';
	}

	public static function render() {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}
		$provider = self::get( 'llm_provider' );
		$llm_ok   = 'openai' === $provider ? self::is_set( 'openai_key' ) : self::is_set( 'anthropic_key' );
		echo '<div class="wrap"><h1>Virtual Friend Zone</h1>';
		echo '<p>Add the app to any page with the shortcode <code>[base44_app]</code> (optional: <code>theme="auto|light|dark"</code>, <code>offset="80"</code> to clear a sticky theme header).</p>';
		echo '<h2>Status</h2><ul>';
		self::status( 'Chat / text AI key (' . $provider . ')', $llm_ok );
		self::status( 'Avatar image generation (OpenAI key)', self::is_set( 'openai_key' ) );
		self::status( 'Voice (ElevenLabs key)', self::is_set( 'elevenlabs_key' ) );
		self::status( 'Stripe secret key', self::is_set( 'stripe_secret' ) );
		self::status( 'Stripe webhook secret', self::is_set( 'stripe_webhook_secret' ) );
		self::status( 'App page detected: ' . ( B44_Frontend::app_url() ?: 'none yet (visit the page that contains the shortcode once)' ), (bool) B44_Frontend::app_url() );
		echo '</ul>';
		echo '<p><strong>Stripe webhook URL:</strong> <code>' . esc_html( rest_url( 'b44app/v1/stripe/webhook' ) ) . '</code><br>Events to send: <code>checkout.session.completed</code>, <code>customer.subscription.created</code>, <code>customer.subscription.updated</code>, <code>customer.subscription.deleted</code>.</p>';

		echo '<form method="post" action="options.php">';
		settings_fields( 'b44_settings_group' );

		echo '<h2>AI</h2><table class="form-table" role="presentation">';
		self::field( 'llm_provider', 'Chat AI provider', array( 'anthropic' => 'Anthropic (Claude)', 'openai' => 'OpenAI' ) );
		self::field( 'anthropic_key', 'Anthropic API key' );
		self::field( 'llm_model', 'Anthropic model', 'text', 'Used for chat, voice, translation and photo analysis.' );
		self::field( 'openai_key', 'OpenAI API key', 'text', 'Needed for avatar image generation, and for chat if OpenAI is the provider.' );
		self::field( 'openai_model', 'OpenAI chat model' );
		self::field( 'image_model', 'OpenAI image model' );
		self::field( 'image_quality', 'Avatar image quality', array( 'low' => 'Low (cheapest, fastest)', 'medium' => 'Medium', 'high' => 'High (slowest)' ), 'Image generation can take 20-60 seconds; make sure your hosting PHP max_execution_time allows it.' );
		self::field( 'elevenlabs_key', 'ElevenLabs API key' );
		echo '</table>';

		echo '<h2>Stripe subscriptions</h2><table class="form-table" role="presentation">';
		self::field( 'stripe_secret', 'Secret key', 'text', 'Prefer defining <code>B44_STRIPE_SECRET</code> in wp-config.php.' );
		self::field( 'stripe_webhook_secret', 'Webhook signing secret' );
		self::field( 'price_plus_monthly', 'Plus: monthly price ID' );
		self::field( 'price_plus_yearly', 'Plus: yearly price ID' );
		self::field( 'price_pro_monthly', 'Pro: monthly price ID' );
		self::field( 'price_pro_yearly', 'Pro: yearly price ID' );
		self::field( 'product_map', 'Product to plan map', 'textarea', 'One per line: <code>prod_xxx=plus</code> or <code>prod_xxx=pro</code>. Lets existing subscribers keep their plan.' );
		self::field( 'bypass_emails', 'Always-Pro emails', 'textarea', 'One email per line. Administrators are always Pro.' );
		echo '</table>';

		echo '<h2>Limits &amp; privacy</h2><table class="form-table" role="presentation">';
		self::field( 'rate_per_minute', 'AI requests per user per minute', 'number' );
		self::field( 'daily_cap', 'AI requests per user per day', 'number', 'Protects your API bill from a single account.' );
		self::field( 'upload_retention_days', 'Keep private photo uploads for (days)', 'number' );
		self::field( 'delete_wp_user', 'Delete the WordPress user on "Delete account"', 'checkbox', 'Users who can edit posts (editors, admins) are never deleted.' );
		self::field( 'delete_data_uninstall', 'Delete all friend data when the plugin is uninstalled', 'checkbox' );
		self::field( 'app_url', 'App page URL override', 'text', 'Normally detected automatically. Used for Stripe return links.' );
		echo '</table>';
		submit_button();
		echo '</form>';

		echo '<hr><h2>Import data exported from Base44</h2>';
		echo '<p>Upload the JSON exports of your <code>AvatarProfile</code> and <code>MoodLog</code> entities. Records are matched to WordPress users by their <code>created_by</code> email, so users must already have a WordPress account with the same email. Avatar images hosted elsewhere are copied into your Media Library. Import in batches of about 50 profiles.</p>';
		echo '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '" enctype="multipart/form-data">';
		wp_nonce_field( 'b44_import' );
		echo '<input type="hidden" name="action" value="b44_import">';
		echo '<p><label>AvatarProfile.json <input type="file" name="profiles" accept=".json,application/json"></label></p>';
		echo '<p><label>MoodLog.json <input type="file" name="moodlogs" accept=".json,application/json"></label></p>';
		submit_button( 'Import', 'secondary' );
		echo '</form>';
		if ( isset( $_GET['b44_imported'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification
			$report = get_transient( 'b44_import_report_' . get_current_user_id() );
			if ( $report ) {
				echo '<div class="notice notice-info"><p>' . wp_kses_post( $report ) . '</p></div>';
			}
		}
		echo '</div>';
	}
}
