Drop the shared POC video file here, named `sample.mp4`.

All seeded movies in `init-db.ts` point their `videoUrl` at this media server
(`http://localhost:8092/sample.mp4` locally, or `http://media-server:8092/sample.mp4`
from inside docker-compose), so a single file is reused for every catalog entry.
