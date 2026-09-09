// One-off cleanup: removes the old 4-digit placeholder movies (movie_0001..movie_1000)
// left over from before the real TMDB-backed seed used 6-digit ids (movie_000001+).
import { CosmosClient } from "@azure/cosmos";

const CONNECTION_STRING =
  process.env.COSMOS_CONNECTION_STRING ||
  "AccountEndpoint=http://localhost:9900/;AccountKey=C2y6yDjf5/R+ob0N8A7Cgv30VRDJIWEHLM+4QDU5DE2nQ9nDuVTqobD4b8mGGyPMbIZnqyMsEcaGQy67XIw/Jw==";

const client = new CosmosClient(CONNECTION_STRING);
const container = client
  .database("EntertainmentSystemDB")
  .container("movieCatalog");

const { resources: oldMovies } = await container.items
  .query({
    query: "SELECT c.id, c.genre FROM c WHERE LENGTH(c.id) = 10",
  })
  .fetchAll();

console.log(`Found ${oldMovies.length} old placeholder movies to delete.`);

for (const movie of oldMovies) {
  await container.item(movie.id, movie.genre).delete();
}

console.log(`Deleted ${oldMovies.length} old placeholder movies.`);
