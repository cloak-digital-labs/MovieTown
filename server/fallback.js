// A small, clearly labelled offline catalog keeps the UI and tests usable when
// TMDB credentials have not been configured. Production uses TMDB automatically.
const movie = (id, title, year, rating, runtime, genres, overview, cast, director, ageRating = 'PG-13', language = 'en') => ({
  id, mediaType: 'movie', title, releaseDate: `${year}-06-15`, voteAverage: rating, runtime, genres,
  overview, cast, director, ageRating, originalLanguage: language,
  posterPath: `/art/movie-${id}.svg`, backdropPath: `/art/movie-${id}-wide.svg`,
});
const show = (id, title, year, rating, genres, overview, cast, creator, seasons = 1, ageRating = 'TV-14') => ({
  id, mediaType: 'tv', title, releaseDate: `${year}-06-15`, firstAirDate: `${year}-06-15`, voteAverage: rating,
  genres, overview, cast, director: creator, creator, ageRating, originalLanguage: 'en', numberOfSeasons: seasons,
  posterPath: `/art/tv-${id}.svg`, backdropPath: `/art/tv-${id}-wide.svg`,
});

const drama = { id: 18, name: 'Drama' };
const action = { id: 28, name: 'Action' };
const sciFi = { id: 878, name: 'Science Fiction' };
const thriller = { id: 53, name: 'Thriller' };
const crime = { id: 80, name: 'Crime' };
const adventure = { id: 12, name: 'Adventure' };
const fantasy = { id: 14, name: 'Fantasy' };
const comedy = { id: 35, name: 'Comedy' };
const mystery = { id: 9648, name: 'Mystery' };
const animation = { id: 16, name: 'Animation' };
const family = { id: 10751, name: 'Family' };

export const fallbackMovies = [
  movie(550, 'Fight Club', 1999, 8.4, 139, [drama, thriller], 'A disillusioned office worker and a charismatic soap maker form an underground fight club that evolves into something far more dangerous.', ['Edward Norton', 'Brad Pitt', 'Helena Bonham Carter'], 'David Fincher', 'R'),
  movie(27205, 'Inception', 2010, 8.4, 148, [action, sciFi, adventure], 'A skilled thief who steals corporate secrets through dream-sharing technology is offered a chance to erase his criminal history.', ['Leonardo DiCaprio', 'Joseph Gordon-Levitt', 'Elliot Page'], 'Christopher Nolan'),
  movie(157336, 'Interstellar', 2014, 8.4, 169, [adventure, drama, sciFi], 'With Earth becoming uninhabitable, a team of explorers travels through a wormhole in space in an attempt to ensure humanity’s survival.', ['Matthew McConaughey', 'Anne Hathaway', 'Jessica Chastain'], 'Christopher Nolan'),
  movie(155, 'The Dark Knight', 2008, 8.5, 152, [action, crime, drama], 'Batman raises the stakes in his war on crime, but the Joker’s reign of chaos pushes Gotham into an unpredictable abyss.', ['Christian Bale', 'Heath Ledger', 'Aaron Eckhart'], 'Christopher Nolan', 'PG-13'),
  movie(693134, 'Dune: Part Two', 2024, 8.2, 166, [sciFi, adventure], 'Paul Atreides unites with Chani and the Fremen while seeking revenge against the conspirators who destroyed his family.', ['Timothée Chalamet', 'Zendaya', 'Rebecca Ferguson'], 'Denis Villeneuve', 'PG-13'),
  movie(872585, 'Oppenheimer', 2023, 8.1, 180, [drama, thriller, { id: 36, name: 'History' }], 'The story of J. Robert Oppenheimer’s role in the development of the atomic bomb during World War II.', ['Cillian Murphy', 'Emily Blunt', 'Robert Downey Jr.'], 'Christopher Nolan', 'R'),
  movie(299536, 'Avengers: Infinity War', 2018, 8.2, 149, [action, adventure, sciFi], 'The Avengers and their allies must sacrifice everything in an attempt to defeat the powerful Thanos before his plan is complete.', ['Robert Downey Jr.', 'Chris Hemsworth', 'Mark Ruffalo'], 'Anthony & Joe Russo'),
  movie(574, 'The Matrix', 1999, 8.2, 136, [action, sciFi], 'A computer hacker learns from mysterious rebels about the true nature of his reality and his role in the war against its controllers.', ['Keanu Reeves', 'Laurence Fishburne', 'Carrie-Anne Moss'], 'Lana & Lilly Wachowski', 'R'),
  movie(238, 'The Godfather', 1972, 8.7, 175, [crime, drama], 'The aging patriarch of an organized crime dynasty transfers control of his clandestine empire to his reluctant son.', ['Marlon Brando', 'Al Pacino', 'James Caan'], 'Francis Ford Coppola', 'R'),
  movie(680, 'Pulp Fiction', 1994, 8.5, 154, [crime, thriller], 'The lives of two mob hitmen, a boxer, a gangster and his wife intertwine in four tales of violence and redemption.', ['John Travolta', 'Samuel L. Jackson', 'Uma Thurman'], 'Quentin Tarantino', 'R'),
  movie(12477, 'Gravity', 2013, 7.2, 91, [sciFi, thriller], 'Two astronauts struggle to survive after a catastrophic accident leaves them stranded in space.', ['Sandra Bullock', 'George Clooney'], 'Alfonso Cuarón'),
  movie(324857, 'Spider-Man: Into the Spider-Verse', 2018, 8.4, 117, [animation, action, adventure], 'Teen Miles Morales becomes the Spider-Man of his universe and must join five spider-powered individuals from other dimensions.', ['Shameik Moore', 'Jake Johnson', 'Hailee Steinfeld'], 'Bob Persichetti, Peter Ramsey & Rodney Rothman'),
].map((item) => ({ ...item, featured: [27205, 693134, 872585].includes(item.id) }));

export const fallbackShows = [
  show(1396, 'Breaking Bad', 2008, 8.9, [drama, crime, thriller], 'A chemistry teacher diagnosed with cancer turns to manufacturing methamphetamine to secure his family’s future.', ['Bryan Cranston', 'Aaron Paul', 'Anna Gunn'], 'Vince Gilligan', 5, 'TV-MA'),
  show(1399, 'Game of Thrones', 2011, 8.4, [fantasy, drama, action], 'Noble families wage war for control of the Iron Throne as an ancient threat returns beyond the Wall.', ['Emilia Clarke', 'Kit Harington', 'Lena Headey'], 'David Benioff & D. B. Weiss', 8, 'TV-MA'),
  show(66732, 'Stranger Things', 2016, 8.6, [sciFi, mystery, drama], 'When a young boy disappears, his friends and family uncover a mysterious experiment and a supernatural force.', ['Winona Ryder', 'David Harbour', 'Millie Bobby Brown'], 'The Duffer Brothers', 4),
  show(94997, 'House of the Dragon', 2022, 8.4, [fantasy, drama, action], 'The Targaryen civil war begins nearly two centuries before the events of Game of Thrones.', ['Emma D’Arcy', 'Matt Smith', 'Olivia Cooke'], 'Ryan Condal & George R. R. Martin', 2, 'TV-MA'),
  show(93405, 'The Last of Us', 2023, 8.6, [drama, action, sciFi], 'Twenty years after a fungal outbreak, a hardened survivor is hired to smuggle a teenager across a brutal United States.', ['Pedro Pascal', 'Bella Ramsey'], 'Craig Mazin & Neil Druckmann', 2, 'TV-MA'),
  show(94605, 'The Bear', 2022, 8.3, [comedy, drama], 'A young chef returns to Chicago to run his family’s sandwich shop and confronts grief, ambition and a demanding kitchen.', ['Jeremy Allen White', 'Ayo Edebiri', 'Lionel Boyce'], 'Christopher Storer', 3),
  show(95400, 'Severance', 2022, 8.4, [sciFi, mystery, thriller], 'Employees at a mysterious corporation have their work memories separated from their personal memories.', ['Adam Scott', 'Britt Lower', 'Zach Cherry'], 'Dan Erickson', 2),
  show(84958, 'Loki', 2021, 8.2, [sciFi, fantasy, action], 'The mercurial villain Loki discovers his purpose beyond conquest and must navigate the sacred timeline.', ['Tom Hiddleston', 'Owen Wilson', 'Sophia Di Martino'], 'Michael Waldron', 2),
].map((item) => ({
  ...item,
  seasons: Array.from({ length: item.numberOfSeasons }, (_, index) => ({
    id: item.id * 100 + index + 1,
    seasonNumber: index + 1,
    name: `Season ${index + 1}`,
    overview: `The story continues in season ${index + 1}.`,
    episodeCount: 8,
    posterPath: item.posterPath,
    episodes: Array.from({ length: 3 }, (_, episodeIndex) => ({
      id: item.id * 1000 + index * 100 + episodeIndex + 1,
      episodeNumber: episodeIndex + 1,
      name: `Episode ${episodeIndex + 1}`,
      overview: 'A new chapter begins.',
      runtime: 45,
      airDate: `${item.releaseDate.slice(0, 4)}-${String(index + 1).padStart(2, '0')}-15`,
    })),
  })),
}));

export const fallbackGenres = [
  { id: 28, name: 'Action', mediaType: 'movie' },
  { id: 12, name: 'Adventure', mediaType: 'movie' },
  { id: 16, name: 'Animation', mediaType: 'movie' },
  { id: 35, name: 'Comedy', mediaType: 'movie' },
  { id: 80, name: 'Crime', mediaType: 'movie' },
  { id: 18, name: 'Drama', mediaType: 'movie' },
  { id: 9648, name: 'Mystery', mediaType: 'movie' },
  { id: 878, name: 'Science Fiction', mediaType: 'movie' },
  { id: 10759, name: 'Action & Adventure', mediaType: 'tv' },
  { id: 16, name: 'Animation', mediaType: 'tv' },
  { id: 35, name: 'Comedy', mediaType: 'tv' },
  { id: 80, name: 'Crime', mediaType: 'tv' },
  { id: 18, name: 'Drama', mediaType: 'tv' },
  { id: 9648, name: 'Mystery', mediaType: 'tv' },
  { id: 10765, name: 'Sci-Fi & Fantasy', mediaType: 'tv' },
];

export const allFallback = [...fallbackMovies, ...fallbackShows];

export function fallbackById(mediaType, id) {
  return allFallback.find((item) => item.mediaType === mediaType && item.id === Number(id));
}

export function fallbackDetails(mediaType, id) {
  const item = fallbackById(mediaType, id);
  if (!item) return null;
  const related = allFallback.filter((candidate) => candidate.mediaType === mediaType && candidate.id !== item.id)
    .sort((a, b) => {
      const aMatch = a.genres.some((genre) => item.genres.some((own) => own.id === genre.id)) ? 1 : 0;
      const bMatch = b.genres.some((genre) => item.genres.some((own) => own.id === genre.id)) ? 1 : 0;
      return bMatch - aMatch || b.voteAverage - a.voteAverage;
    }).slice(0, 6);
  return { ...item, similar: related, videos: [], catalogMode: 'demo' };
}

export function fallbackSearch({ query = '', type = 'all', genre, year, language, rating } = {}) {
  const q = query.trim().toLowerCase();
  return allFallback.filter((item) => {
    if (type !== 'all' && item.mediaType !== type) return false;
    if (q && !`${item.title} ${item.overview}`.toLowerCase().includes(q)) return false;
    if (genre && !item.genres.some((entry) => entry.id === Number(genre) || entry.name.toLowerCase() === String(genre).toLowerCase())) return false;
    if (year && !item.releaseDate.startsWith(String(year))) return false;
    if (language && item.originalLanguage !== language) return false;
    if (rating && item.voteAverage < Number(rating)) return false;
    return true;
  }).map((item) => ({ ...item, similar: undefined, seasons: item.mediaType === 'tv' ? undefined : item.seasons }));
}
