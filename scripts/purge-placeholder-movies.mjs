// One-off cleanup: removes the old 4-digit placeholder movies (movie_0001..movie_1000)
// left over from before the real TMDB-backed seed used 6-digit ids (movie_000001+).
import { MongoClient } from "mongodb";

const CONNECTION_STRING =
  process.env.MONGO_CONNECTION_STRING?.trim() || undefined;
if (!CONNECTION_STRING) {
  throw new Error("MONGO_CONNECTION_STRING must be set.");
}

const client = new MongoClient(CONNECTION_STRING);
const collection = client
  .db(process.env.MONGO_DATABASE ?? "EntertainmentSystemDB")
  .collection("movieCatalog");

const oldMovies = await collection
  .find({ id: /^movie_\d{4}$/ })
  .project({ id: 1, genre: 1 })
  .toArray();

console.log(`Found ${oldMovies.length} old placeholder movies to delete.`);

for (const movie of oldMovies) {
  await collection.deleteOne({ id: movie.id, genre: movie.genre });
}

console.log(`Deleted ${oldMovies.length} old placeholder movies.`);
