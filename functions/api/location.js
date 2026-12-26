/* ============================================================
   Cloudflare Pages Function: /api/location
   Returns nearest major airport IATA code + country using
   Cloudflare's built-in `request.cf` geolocation headers.
   - Zero external API calls or rate limits
   - Zero raw IP addresses stored or returned
   - Great Indian + global airport coverage (BBS, DEL, BOM, CCU...)
   ============================================================ */

const AIRPORTS = [
  // India (comprehensive coverage — Odisha, metros, regional hubs)
  { code: 'BBS', city: 'Bhubaneswar', country: 'IN', lat: 20.2444, lon: 85.8178 },
  { code: 'DEL', city: 'Delhi', country: 'IN', lat: 28.5562, lon: 77.1000 },
  { code: 'BOM', city: 'Mumbai', country: 'IN', lat: 19.0896, lon: 72.8656 },
  { code: 'CCU', city: 'Kolkata', country: 'IN', lat: 22.6547, lon: 88.4467 },
  { code: 'BLR', city: 'Bengaluru', country: 'IN', lat: 13.1986, lon: 77.7066 },
  { code: 'MAA', city: 'Chennai', country: 'IN', lat: 12.9941, lon: 80.1709 },
  { code: 'HYD', city: 'Hyderabad', country: 'IN', lat: 17.2403, lon: 78.4294 },
  { code: 'PNQ', city: 'Pune', country: 'IN', lat: 18.5822, lon: 73.9197 },
  { code: 'AMD', city: 'Ahmedabad', country: 'IN', lat: 23.0772, lon: 72.6347 },
  { code: 'JAI', city: 'Jaipur', country: 'IN', lat: 26.8242, lon: 75.8122 },
  { code: 'LKO', city: 'Lucknow', country: 'IN', lat: 26.7606, lon: 80.8893 },
  { code: 'COK', city: 'Kochi', country: 'IN', lat: 10.1520, lon: 76.4019 },
  { code: 'TRV', city: 'Trivandrum', country: 'IN', lat: 8.4821, lon: 76.9201 },
  { code: 'GAU', city: 'Guwahati', country: 'IN', lat: 26.1061, lon: 91.5859 },
  { code: 'GOI', city: 'Goa', country: 'IN', lat: 15.3808, lon: 73.8314 },
  { code: 'IXC', city: 'Chandigarh', country: 'IN', lat: 30.6735, lon: 76.7885 },
  { code: 'PAT', city: 'Patna', country: 'IN', lat: 25.5913, lon: 85.0880 },
  { code: 'IXR', city: 'Ranchi', country: 'IN', lat: 23.3143, lon: 85.3217 },
  { code: 'RPR', city: 'Raipur', country: 'IN', lat: 21.1804, lon: 81.7388 },
  { code: 'VTZ', city: 'Visakhapatnam', country: 'IN', lat: 17.7212, lon: 83.2245 },
  { code: 'VNS', city: 'Varanasi', country: 'IN', lat: 25.4524, lon: 82.8593 },
  { code: 'IDR', city: 'Indore', country: 'IN', lat: 22.7218, lon: 75.8011 },
  { code: 'NAG', city: 'Nagpur', country: 'IN', lat: 21.0922, lon: 79.0472 },
  { code: 'BPL', city: 'Bhopal', country: 'IN', lat: 23.2875, lon: 77.3374 },
  { code: 'SXR', city: 'Srinagar', country: 'IN', lat: 33.9871, lon: 74.7742 },
  { code: 'IXB', city: 'Bagdogra', country: 'IN', lat: 26.6812, lon: 88.3286 },
  { code: 'IXM', city: 'Madurai', country: 'IN', lat: 9.8345, lon: 78.0934 },
  { code: 'STV', city: 'Surat', country: 'IN', lat: 21.1141, lon: 72.7418 },
  { code: 'JRG', city: 'Jharsuguda', country: 'IN', lat: 21.9135, lon: 84.0504 },

  // Major Global Hubs
  { code: 'DXB', city: 'Dubai', country: 'AE', lat: 25.2532, lon: 55.3657 },
  { code: 'DOH', city: 'Doha', country: 'QA', lat: 25.2731, lon: 51.6081 },
  { code: 'SIN', city: 'Singapore', country: 'SG', lat: 1.3644, lon: 103.9915 },
  { code: 'BKK', city: 'Bangkok', country: 'TH', lat: 13.6900, lon: 100.7501 },
  { code: 'KUL', city: 'Kuala Lumpur', country: 'MY', lat: 2.7456, lon: 101.7072 },
  { code: 'DAC', city: 'Dhaka', country: 'BD', lat: 23.8433, lon: 90.3978 },
  { code: 'KTM', city: 'Kathmandu', country: 'NP', lat: 27.6966, lon: 85.3591 },
  { code: 'CMB', city: 'Colombo', country: 'LK', lat: 7.1808, lon: 79.8841 },
  { code: 'HKG', city: 'Hong Kong', country: 'HK', lat: 22.3080, lon: 113.9185 },
  { code: 'HND', city: 'Tokyo', country: 'JP', lat: 35.5494, lon: 139.7798 },
  { code: 'ICN', city: 'Seoul', country: 'KR', lat: 37.4602, lon: 126.4407 },
  { code: 'SYD', city: 'Sydney', country: 'AU', lat: -33.9399, lon: 151.1753 },
  { code: 'MEL', city: 'Melbourne', country: 'AU', lat: -37.6690, lon: 144.8410 },
  { code: 'LHR', city: 'London', country: 'GB', lat: 51.4700, lon: -0.4543 },
  { code: 'CDG', city: 'Paris', country: 'FR', lat: 49.0097, lon: 2.5479 },
  { code: 'FRA', city: 'Frankfurt', country: 'DE', lat: 50.0379, lon: 8.5622 },
  { code: 'AMS', city: 'Amsterdam', country: 'NL', lat: 52.3105, lon: 4.7683 },
  { code: 'ZRH', city: 'Zurich', country: 'CH', lat: 47.4582, lon: 8.5555 },
  { code: 'FCO', city: 'Rome', country: 'IT', lat: 41.8003, lon: 12.2389 },
  { code: 'MAD', city: 'Madrid', country: 'ES', lat: 40.4983, lon: -3.5676 },
  { code: 'JFK', city: 'New York', country: 'US', lat: 40.6413, lon: -73.7781 },
  { code: 'LAX', city: 'Los Angeles', country: 'US', lat: 33.9416, lon: -118.4085 },
  { code: 'SFO', city: 'San Francisco', country: 'US', lat: 37.6213, lon: -122.3790 },
  { code: 'ORD', city: 'Chicago', country: 'US', lat: 41.9742, lon: -87.9073 },
  { code: 'DFW', city: 'Dallas', country: 'US', lat: 32.8998, lon: -97.0403 },
  { code: 'YYZ', city: 'Toronto', country: 'CA', lat: 43.6777, lon: -79.6248 },
  { code: 'GRU', city: 'Sao Paulo', country: 'BR', lat: -23.4356, lon: -46.4731 },
  { code: 'JNB', city: 'Johannesburg', country: 'ZA', lat: -26.1367, lon: 28.2411 },
];

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function findNearestAirport(lat, lon) {
  let best = AIRPORTS[0];
  let bestDist = Infinity;
  for (const ap of AIRPORTS) {
    const d = haversineKm(lat, lon, ap.lat, ap.lon);
    if (d < bestDist) {
      bestDist = d;
      best = ap;
    }
  }
  return best;
}

export async function onRequestGet({ request }) {
  const cf = request.cf || {};
  const country = typeof cf.country === 'string' ? cf.country.toUpperCase() : '';
  const region = typeof cf.region === 'string' ? cf.region : '';
  const city = typeof cf.city === 'string' ? cf.city : '';
  const lat = Number(cf.latitude);
  const lon = Number(cf.longitude);

  let airport = null;

  // Prefer Odisha -> BBS cleanly if region mentions Odisha/Orissa
  if (country === 'IN' && /odisha|orissa/i.test(region)) {
    airport = AIRPORTS[0]; // BBS (Bhubaneswar)
  } else if (Number.isFinite(lat) && Number.isFinite(lon)) {
    airport = findNearestAirport(lat, lon);
  } else if (country === 'IN') {
    airport = AIRPORTS[1]; // DEL fallback
  }

  return new Response(
    JSON.stringify({
      country: country || (airport ? airport.country : ''),
      region,
      city: city || (airport ? airport.city : ''),
      iata: airport ? airport.code : 'XDZ',
      airportCity: airport ? airport.city : 'Cross Pad',
    }),
    {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'private, max-age=3600',
      },
    }
  );
}
