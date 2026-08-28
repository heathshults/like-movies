export interface UserProfile {
  id: string;
  name: string;
  email: string;
  favoriteGenres: string[];
  createdAt: string;
}

/* Example user profile item
{
  "id": "user_001",
  "name": "Ada Lovelace",
  "email": "ada@example.com",
  "favoriteGenres": ["Sci-Fi", "Drama"],
  "createdAt": "2026-08-28T14:55:00Z"
}
*/
