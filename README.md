Deploy guide
Open WordPress Admin → Plugins → Add New → Upload Plugin, choose base44-app.zip, then Install Now → Activate. The zip's top-level folder is already base44-app/.
Go to Settings → Virtual Friend Zone and enter:
the Anthropic key (or switch to OpenAI);
the OpenAI key (for avatars);
the ElevenLabs key;
the Stripe secret key.
Better still, put secrets in wp-config.php, e.g. define('B44_STRIPE_SECRET','sk_live_…');.
Create a page, add a Shortcode block containing [base44_app], and publish it. Visit it once so the plugin records the page URL for Stripe return links. If a sticky theme header covers the app's header, use [base44_app offset="80"].
In Stripe, add a webhook to the URL shown on the settings page. Send checkout.session.completed and the three customer.subscription.* events, then paste the signing secret into settings.
Enable Settings → General → Anyone can register if you want sign-ups.
Exclude the app page from any IONOS or plugin caching. The plugin already sends no-cache headers and DONOTCACHEPAGE.
Optional: import old data under Settings → Virtual Friend Zone → Import. Upload the AvatarProfile and MoodLog JSON exports in batches of about 50 profiles.
Test with a free account, then a Pro account, before announcing it.
