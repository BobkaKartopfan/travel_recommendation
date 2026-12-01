const searchForm = document.querySelector('.search-bar');
const searchInput = searchForm.elements.keyword;
const recommendations = document.querySelector('#recommendations');
let searchRequest;
let clockTimer;

function normalize(text) {
  return text.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
}

function findDestinations(data, keyword) {
  if (keyword === 'beach' || keyword === 'beaches') return data.beaches;
  if (keyword === 'temple' || keyword === 'temples') return data.temples;

  if (['country', 'countries', 'city', 'cities'].includes(keyword)) {
    return data.countries.flatMap(country => country.cities);
  }

  const matchingCities = data.countries.flatMap(country => {
    if (normalize(country.name).includes(keyword)) return country.cities;
    return country.cities.filter(city => normalize(city.name).includes(keyword));
  });

  const otherPlaces = [...data.temples, ...data.beaches];
  return matchingCities.concat(otherPlaces.filter(place => normalize(place.name).includes(keyword)));
}

function showMessage(message) {
  const paragraph = document.createElement('p');
  paragraph.textContent = message;
  recommendations.replaceChildren(paragraph);
}

function destinationCard(place) {
  const card = document.createElement('article');
  const title = document.createElement('h2');
  const description = document.createElement('p');

  title.textContent = place.name;
  description.textContent = place.description;

  if (place.imageUrl) {
    const image = document.createElement('img');
    image.alt = '';
    image.loading = 'lazy';
    image.addEventListener('error', () => image.remove(), { once: true });
    image.src = place.imageUrl;
    card.append(image);
  }

  card.append(title, description);

  if (place.timeZone) {
    const localTime = document.createElement('p');
    const clock = document.createElement('time');
    localTime.className = 'local-time';
    clock.dataset.timeZone = place.timeZone;
    clock.setAttribute('aria-live', 'off');
    localTime.append('Local time ', clock);
    card.append(localTime);
  }

  return card;
}

function updateLocalTimes() {
  const now = new Date();
  const clocks = recommendations.querySelectorAll('time[data-time-zone]');

  for (const clock of clocks) {
    clock.dateTime = now.toISOString();
    clock.textContent = now.toLocaleTimeString(undefined, {
      timeZone: clock.dataset.timeZone,
      timeStyle: 'short'
    });
  }

  if (clocks.length) {
    clockTimer = setTimeout(updateLocalTimes, 60000 - now.getTime() % 60000);
  }
}

searchForm.addEventListener('submit', async event => {
  event.preventDefault();
  searchRequest?.abort();
  clearTimeout(clockTimer);

  const keyword = normalize(searchInput.value);
  if (!keyword) {
    showMessage('Enter a destination or category.');
    return;
  }

  if (location.protocol === 'file:') {
    showMessage('Run node server.js in this folder, then open http://127.0.0.1:8000/ to search.');
    return;
  }

  searchRequest = new AbortController();
  const { signal } = searchRequest;
  showMessage('Searching for destinations…');

  try {
    const response = await fetch('./travel_recommendation_api.json', { signal });
    if (!response.ok) throw new Error('Could not load destinations');

    const data = await response.json();
    if (signal.aborted) return;

    const destinations = findDestinations(data, keyword);
    if (destinations.length) {
      recommendations.replaceChildren(...destinations.map(destinationCard));
      updateLocalTimes();
    } else {
      showMessage('No destinations found.');
    }
  } catch {
    if (!signal.aborted) showMessage('Could not load destinations. Please try again.');
  }
});

searchForm.addEventListener('reset', () => {
  searchRequest?.abort();
  clearTimeout(clockTimer);
  recommendations.replaceChildren();
});
