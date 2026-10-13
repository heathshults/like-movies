import Profile from "./Profile";

export default function ProfilePage() {
  // Sample data until profiles are loaded from the users collection.
  const data = {
    name: "John Doe",
    email: "john.doe@example.com",
    bio: "Frequent flyer. Sci-fi first, documentaries on long hauls.",
    location: "Dallas, TX",
    memberSince: "2026-08-28T14:55:00Z",
    favoriteGenres: ["Sci-Fi", "Drama", "Documentary"],
    stats: { moviesWatched: 42, minutesWatched: 5130 },
    recentActivity: [
      {
        title: "Orbital Drift",
        genre: "Sci-Fi",
        watchedAt: "2026-10-11T18:30:00Z",
        progressPercent: 64,
      },
      {
        title: "The Long Way Home",
        genre: "Drama",
        watchedAt: "2026-10-08T09:10:00Z",
        progressPercent: 100,
      },
    ],
  };

  return <Profile data={data} />;
}
