export interface Recommendation {
  movieId: string;
  title: string;
}

export interface MovieCatalogItem {
  id: string;
  title: string;
  genre: string;
  durationMinutes: number;
  releaseDate: string;
  videoUrl: string;
  posterUrl: string;
  description: string;
  tags: string[];
  recommendations: Recommendation[];
  _ts: number;
}

/* Example movie catalog item  
{
  "id": "movie_001",
  "title": "The Matrix",
  "genre": "Sci-Fi",
  "durationMinutes": 136,
  "releaseDate": "1999-03-31",
  "videoUrl": "https://edge.local",
  "posterUrl": "https://edge.local",
  "description": "A computer hacker learns from mysterious rebels about the true nature of his reality.",
  "tags": ["cyberpunk", "action", "keanu"],
  "recommendations": [
    { "movieId": "movie_008", "title": "Inception" },
    { "movieId": "movie_022", "title": "Blade Runner 2049" }
  ],
  "_ts": 1711216400
}
*/
