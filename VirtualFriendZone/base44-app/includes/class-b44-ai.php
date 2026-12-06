<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Server-side calls to the AI providers (replaces Base44 InvokeLLM / GenerateImage).
 * API keys never leave the server.
 */
class B44_AI {

	private static function post_json( $url, $headers, $body, $timeout = 60 ) {
		if ( function_exists( 'set_time_limit' ) ) {
			@set_time_limit( $timeout + 30 ); // phpcs:ignore
		}
		$res = wp_remote_post( $url, array(
			'timeout' => $timeout,
			'headers' => array_merge( array( 'Content-Type' => 'application/json' ), $headers ),
			'body'    => wp_json_encode( $body ),
		) );
		if ( is_wp_error( $res ) ) {
			error_log( 'b44 ai transport error: ' . $res->get_error_message() ); // phpcs:ignore
			return new WP_Error( 'ai_unreachable', 'The AI service could not be reached.', array( 'status' => 502 ) );
		}
		$code = wp_remote_retrieve_response_code( $res );
		$data = json_decode( wp_remote_retrieve_body( $res ), true );
		if ( $code >= 400 ) {
			$msg = isset( $data['error']['message'] ) ? $data['error']['message'] : 'HTTP ' . $code;
			error_log( 'b44 ai provider error: ' . $msg ); // phpcs:ignore
			return new WP_Error( 'ai_error', 'The AI service reported a problem. Please try again.', array( 'status' => 502 ) );
		}
		return is_array( $data ) ? $data : array();
	}

	/**
	 * Text completion. $images = array of array( mime, bytes ).
	 * Returns a string, or (when $json) a decoded array, or WP_Error.
	 */
	public static function llm( $prompt, $json = false, $images = array(), $max_tokens = 1024 ) {
		$provider = B44_Settings::get( 'llm_provider' );
		if ( $json ) {
			$prompt .= "\n\nRespond with ONLY a single valid JSON object. No markdown fences, no commentary.";
		}
		if ( 'openai' === $provider ) {
			$key = B44_Settings::get( 'openai_key' );
			if ( ! $key ) {
				return new WP_Error( 'no_ai', 'The AI service is not configured.', array( 'status' => 503 ) );
			}
			$content = array( array( 'type' => 'text', 'text' => $prompt ) );
			foreach ( $images as $img ) {
				$content[] = array( 'type' => 'image_url', 'image_url' => array( 'url' => 'data:' . $img[0] . ';base64,' . base64_encode( $img[1] ) ) );
			}
			$body = array( 'model' => B44_Settings::get( 'openai_model' ), 'messages' => array( array( 'role' => 'user', 'content' => $images ? $content : $prompt ) ) );
			if ( $json ) {
				$body['response_format'] = array( 'type' => 'json_object' );
			}
			$data = self::post_json( 'https://api.openai.com/v1/chat/completions', array( 'Authorization' => 'Bearer ' . $key ), $body );
			if ( is_wp_error( $data ) ) {
				return $data;
			}
			$text = isset( $data['choices'][0]['message']['content'] ) ? (string) $data['choices'][0]['message']['content'] : '';
		} else {
			$key = B44_Settings::get( 'anthropic_key' );
			if ( ! $key ) {
				return new WP_Error( 'no_ai', 'The AI service is not configured.', array( 'status' => 503 ) );
			}
			$content = array();
			foreach ( $images as $img ) {
				$content[] = array( 'type' => 'image', 'source' => array( 'type' => 'base64', 'media_type' => $img[0], 'data' => base64_encode( $img[1] ) ) );
			}
			$content[] = array( 'type' => 'text', 'text' => $prompt );
			$data = self::post_json(
				'https://api.anthropic.com/v1/messages',
				array( 'x-api-key' => $key, 'anthropic-version' => '2023-06-01' ),
				array( 'model' => B44_Settings::get( 'llm_model' ), 'max_tokens' => $max_tokens, 'messages' => array( array( 'role' => 'user', 'content' => $content ) ) )
			);
			if ( is_wp_error( $data ) ) {
				return $data;
			}
			$text = '';
			foreach ( (array) ( isset( $data['content'] ) ? $data['content'] : array() ) as $block ) {
				if ( isset( $block['type'], $block['text'] ) && 'text' === $block['type'] ) {
					$text .= $block['text'];
				}
			}
		}
		$text = trim( $text );
		if ( ! $json ) {
			return $text;
		}
		return self::parse_json( $text );
	}

	/** Tolerant JSON extraction (handles stray fences or prose around the object). */
	public static function parse_json( $text ) {
		$start = strpos( $text, '{' );
		$end   = strrpos( $text, '}' );
		if ( false !== $start && false !== $end && $end > $start ) {
			$decoded = json_decode( substr( $text, $start, $end - $start + 1 ), true );
			if ( is_array( $decoded ) ) {
				return $decoded;
			}
		}
		return array( '_raw' => $text );
	}

	/** Generates a portrait. $refs = array( array( mime, bytes ) ). Returns image bytes or WP_Error. */
	public static function image( $prompt, $refs = array() ) {
		$key = B44_Settings::get( 'openai_key' );
		if ( ! $key ) {
			return new WP_Error( 'no_image', 'Avatar generation is not configured.', array( 'status' => 503 ) );
		}
		$model   = B44_Settings::get( 'image_model' );
		$quality = B44_Settings::get( 'image_quality' );
		if ( $refs ) {
			$boundary = 'b44' . wp_generate_password( 24, false );
			$body     = '';
			$fields   = array( 'model' => $model, 'prompt' => $prompt, 'size' => '1024x1024', 'quality' => $quality, 'output_format' => 'jpeg', 'output_compression' => '85' );
			foreach ( $fields as $k => $v ) {
				$body .= "--{$boundary}\r\nContent-Disposition: form-data; name=\"{$k}\"\r\n\r\n{$v}\r\n";
			}
			foreach ( $refs as $i => $r ) {
				$ext   = 'image/png' === $r[0] ? 'png' : ( 'image/webp' === $r[0] ? 'webp' : 'jpg' );
				$body .= "--{$boundary}\r\nContent-Disposition: form-data; name=\"image[]\"; filename=\"ref{$i}.{$ext}\"\r\nContent-Type: {$r[0]}\r\n\r\n{$r[1]}\r\n";
			}
			$body .= "--{$boundary}--\r\n";
			@set_time_limit( 180 ); // phpcs:ignore
			$res = wp_remote_post( 'https://api.openai.com/v1/images/edits', array(
				'timeout' => 150,
				'headers' => array( 'Authorization' => 'Bearer ' . $key, 'Content-Type' => 'multipart/form-data; boundary=' . $boundary ),
				'body'    => $body,
			) );
			if ( is_wp_error( $res ) ) {
				return new WP_Error( 'ai_unreachable', 'The image service could not be reached.', array( 'status' => 502 ) );
			}
			$code = wp_remote_retrieve_response_code( $res );
			$data = json_decode( wp_remote_retrieve_body( $res ), true );
			if ( $code >= 400 ) {
				error_log( 'b44 image error: ' . ( isset( $data['error']['message'] ) ? $data['error']['message'] : $code ) ); // phpcs:ignore
				return new WP_Error( 'ai_error', 'Could not generate the avatar image.', array( 'status' => 502 ) );
			}
		} else {
			$data = self::post_json( 'https://api.openai.com/v1/images/generations', array( 'Authorization' => 'Bearer ' . $key ), array(
				'model' => $model, 'prompt' => $prompt, 'size' => '1024x1024', 'quality' => $quality, 'output_format' => 'jpeg', 'output_compression' => 85, 'n' => 1,
			), 150 );
			if ( is_wp_error( $data ) ) {
				return $data;
			}
		}
		$b64 = isset( $data['data'][0]['b64_json'] ) ? $data['data'][0]['b64_json'] : '';
		$raw = $b64 ? base64_decode( $b64, true ) : false;
		return $raw ? $raw : new WP_Error( 'ai_error', 'Could not generate the avatar image.', array( 'status' => 502 ) );
	}

	const VOICE_MAP = array(
		'female_soft'    => 'EXAVITQu4vr4xnSDxMaL',
		'female_bright'  => 'FGY2WhTYpPnrIDTdsKH5',
		'female_warm'    => 'cgSgspJ2msm6clMCkdW9',
		'male_deep'      => 'pNInz6obpgDQGcFmaJgB',
		'male_friendly'  => 'N2lVS1w4EtoT3dr4eOWO',
		'male_energetic' => 'TX3LPaxmHKxFdv7VOQHJ',
		'neutral'        => 'SAz9YHcvj6GT2YYXdXww',
	);
	const GENDER_VOICE = array(
		'female'     => 'EXAVITQu4vr4xnSDxMaL',
		'male'       => 'pNInz6obpgDQGcFmaJgB',
		'non-binary' => 'SAz9YHcvj6GT2YYXdXww',
	);

	/** ElevenLabs text-to-speech. Returns base64 mp3 or WP_Error. */
	public static function tts( $text, $voice_preset, $gender ) {
		$key = B44_Settings::get( 'elevenlabs_key' );
		if ( ! $key ) {
			return new WP_Error( 'no_tts', 'Voice is not configured.', array( 'status' => 503 ) );
		}
		$voice = 'EXAVITQu4vr4xnSDxMaL';
		if ( isset( self::VOICE_MAP[ $voice_preset ] ) ) {
			$voice = self::VOICE_MAP[ $voice_preset ];
		} elseif ( isset( self::GENDER_VOICE[ $gender ] ) ) {
			$voice = self::GENDER_VOICE[ $gender ];
		}
		$args = array(
			'timeout' => 45,
			'headers' => array( 'xi-api-key' => $key, 'Content-Type' => 'application/json', 'Accept' => 'audio/mpeg' ),
			'body'    => wp_json_encode( array(
				'text'           => $text,
				'model_id'       => 'eleven_multilingual_v2',
				'voice_settings' => array( 'stability' => 0.4, 'similarity_boost' => 0.85, 'style' => 0.15, 'use_speaker_boost' => true ),
			) ),
		);
		$res = null;
		for ( $attempt = 0; $attempt < 2; $attempt++ ) { // one retry on transient errors
			$res = wp_remote_post( 'https://api.elevenlabs.io/v1/text-to-speech/' . $voice, $args );
			if ( ! is_wp_error( $res ) ) {
				$code = wp_remote_retrieve_response_code( $res );
				if ( $code < 400 ) {
					break;
				}
				if ( ( 429 === $code || $code >= 500 ) && 0 === $attempt ) {
					usleep( 500000 );
					continue;
				}
			}
			break;
		}
		if ( is_wp_error( $res ) || wp_remote_retrieve_response_code( $res ) >= 400 ) {
			error_log( 'b44 tts error' ); // phpcs:ignore
			return new WP_Error( 'tts_failed', 'TTS generation failed.', array( 'status' => 502 ) );
		}
		return array( 'audio_base64' => base64_encode( wp_remote_retrieve_body( $res ) ), 'mime_type' => 'audio/mpeg' );
	}
}
