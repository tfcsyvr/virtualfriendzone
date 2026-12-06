# Virtual Friend Zone: React source (WordPress build)

    npm install
    npm run build      # writes ../base44-app/assets/app.js and app.css

The build output path is set in vite.config.js (`outDir`). Copy the generated
`app.js` and `app.css` into the plugin's `assets/` folder, then re-zip the plugin.
`reference/original-base44/` holds the original Base44 backend functions and entity
schemas for reference only; nothing there is used at runtime.
