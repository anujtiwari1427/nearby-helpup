# Google sign-in

1. In Google Cloud, create an OAuth client of type **Web application**. Add `https://nearby-helpup-chi.vercel.app` to its authorized JavaScript origins. Include any other origin where the official button will run. For local development add `http://localhost:5173`.
2. Configure the consent screen and test users if the Google project is in testing.
3. Set the public Web client ID as `GOOGLE_CLIENT_ID` on the FastAPI service. This flow needs no client secret. Use persistent database storage and back up existing data before redeploying. The repository's Render configuration defaults to a local SQLite file.
4. Deploy the backend from main. Startup creates the Google identity and single-use app code tables. Verify that `/api/v1/auth/google/config` returns a client ID. The web client loads Google's button only after that check.
5. Test sign-in in a browser. A matching email requires the existing Nearby HelpUp password before the Google identity can be linked. Later logins use Google's stable account identifier.
6. In the Android app, choose Google in the browser. Copy the single-use code back into the app within two minutes. Never share the code.

The production Render hostname has the public client ID as a fallback. To disable Google login, set GOOGLE_CLIENT_ID to disabled and restart the service. Email sign-in remains available.
