# G&H Towing 24/7 AIS Relay Server

A lightweight, zero-dependency Node.js relay server that holds **1 single 24/7 connection** to Open Waters AIS for all 38 G&H Towing tugboats and serves instant live positions + shared maintenance notes to unlimited Android crew phones.

## 1-Click Cloud Deployment (Render or Railway)
1. Go to [render.com](https://render.com) (or [railway.app](https://railway.app)) and sign in with GitHub.
2. Create a new **Web Service** connected to `ErraticGalaxy/gh-towing-relay`.
3. Add environment variable: `OPENWATERS_API_KEY` = your Open Waters API token.
4. Deploy! Copy your public HTTPS URL (e.g., `https://gh-towing-relay.onrender.com`) and put it in the Android app's `local.properties` under `RELAY_URL=`.
