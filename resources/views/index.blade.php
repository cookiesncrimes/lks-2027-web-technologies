<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Interactive Map Indonesia</title>
  <link rel="stylesheet" href=" {{asset('css/style.css')}}">
  <script src="{{asset('js/script.js')}}" defer></script>
</head>
<body>
  <main id="viewport" aria-label="Interactive map of Indonesia">
    <div id="world">
      <img id="map" src="{{ asset('image/indonesia.png')}}" alt="Map of Indonesia" draggable="false">
      <svg id="connections" viewBox="0 0 982 450" aria-label="Connections"></svg>
      <div id="pins"></div>
    </div>
    <aside id="route-panel">
      <h1>Find Route</h1>
      <form id="route-form">
        <input id="from" list="locations" placeholder="From pinpoint" aria-label="From pinpoint" autocomplete="off" required>
        <input id="to" list="locations" placeholder="To pinpoint" aria-label="To pinpoint" autocomplete="off" required>
        <datalist id="locations"></datalist>
        <button id="search" disabled>Search</button>
      </form>
      <div class="sort">Sort By
        <button type="button" class="active" data-sort="duration">Fastest</button>
        <button type="button" data-sort="cost">Cheapest</button>
      </div>
      <div id="results" aria-live="polite"></div>
    </aside>
    <div id="popup" hidden></div>
    <div id="hint">Double-click map to add pinpoint · Ctrl + scroll to zoom</div>
  </main>
</body>
</html>