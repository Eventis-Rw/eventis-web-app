# Eventis Web

Eventis Web runs on Next.js. Install the web dependencies with `npm ci` and start the development server with `npm run dev`. For a production build, run `npm run build` and then `npm start`.

The App Router serves browser pages for the feed, event details, email sign-in, Chat, FindLove, Live, organiser tools, receipt submission, and account settings. Browser requests to `/api/v1` use the deployed Eventis API by default. Set `EVENTIS_API_URL` to choose a different backend. Set `NEXT_PUBLIC_EVENTIS_API_URL` to the same backend origin for Socket.IO when changing environments. LiveKit connection details come from the API after the member starts or joins a room.
