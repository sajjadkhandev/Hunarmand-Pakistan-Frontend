// All-Pakistan Cities Dataset with GPS coordinates for "Near Me" matching

export const PAKISTAN_CITIES = [
  // Federal Capital
  { name: 'Islamabad', province: 'ICT', lat: 33.6844, lng: 73.0479 },
  // Punjab
  { name: 'Lahore', province: 'Punjab', lat: 31.5204, lng: 74.3587 },
  { name: 'Rawalpindi', province: 'Punjab', lat: 33.5651, lng: 73.0169 },
  { name: 'Faisalabad', province: 'Punjab', lat: 31.4504, lng: 73.1350 },
  { name: 'Multan', province: 'Punjab', lat: 30.1575, lng: 71.5249 },
  { name: 'Gujranwala', province: 'Punjab', lat: 32.1877, lng: 74.1945 },
  { name: 'Sialkot', province: 'Punjab', lat: 32.4945, lng: 74.5229 },
  { name: 'Bahawalpur', province: 'Punjab', lat: 29.3544, lng: 71.6911 },
  { name: 'Sargodha', province: 'Punjab', lat: 32.0740, lng: 72.6861 },
  { name: 'Sheikhupura', province: 'Punjab', lat: 31.7167, lng: 73.9850 },
  { name: 'Jhang', province: 'Punjab', lat: 31.2781, lng: 72.3317 },
  { name: 'Rahim Yar Khan', province: 'Punjab', lat: 28.4212, lng: 70.2989 },
  { name: 'Gujrat', province: 'Punjab', lat: 32.5731, lng: 74.1005 },
  { name: 'Kasur', province: 'Punjab', lat: 31.1179, lng: 74.4408 },
  { name: 'Sahiwal', province: 'Punjab', lat: 30.6682, lng: 73.1114 },
  { name: 'Okara', province: 'Punjab', lat: 30.8090, lng: 73.4508 },
  { name: 'Wah Cantt', province: 'Punjab', lat: 33.7715, lng: 72.7511 },
  { name: 'Jhelum', province: 'Punjab', lat: 32.9425, lng: 73.7257 },
  { name: 'Attock', province: 'Punjab', lat: 33.7680, lng: 72.3607 },
  { name: 'Chakwal', province: 'Punjab', lat: 32.9328, lng: 72.8630 },
  { name: 'Dera Ghazi Khan', province: 'Punjab', lat: 30.0489, lng: 70.6455 },
  // Sindh
  { name: 'Karachi', province: 'Sindh', lat: 24.8607, lng: 67.0011 },
  { name: 'Hyderabad', province: 'Sindh', lat: 25.3960, lng: 68.3578 },
  { name: 'Sukkur', province: 'Sindh', lat: 27.7052, lng: 68.8574 },
  { name: 'Larkana', province: 'Sindh', lat: 27.5590, lng: 68.2120 },
  { name: 'Nawabshah', province: 'Sindh', lat: 26.2442, lng: 68.4100 },
  { name: 'Mirpurkhas', province: 'Sindh', lat: 25.5276, lng: 69.0159 },
  { name: 'Jacobabad', province: 'Sindh', lat: 28.2819, lng: 68.4376 },
  { name: 'Thatta', province: 'Sindh', lat: 24.7475, lng: 67.9235 },
  // Khyber Pakhtunkhwa
  { name: 'Peshawar', province: 'KPK', lat: 34.0151, lng: 71.5249 },
  { name: 'Mardan', province: 'KPK', lat: 34.1986, lng: 72.0404 },
  { name: 'Abbottabad', province: 'KPK', lat: 34.1688, lng: 73.2215 },
  { name: 'Swat', province: 'KPK', lat: 34.7717, lng: 72.3602 },
  { name: 'Kohat', province: 'KPK', lat: 33.5889, lng: 71.4429 },
  { name: 'D.I. Khan', province: 'KPK', lat: 31.8327, lng: 70.9024 },
  { name: 'Bannu', province: 'KPK', lat: 32.9889, lng: 70.6056 },
  { name: 'Charsadda', province: 'KPK', lat: 34.1482, lng: 71.7406 },
  { name: 'Nowshera', province: 'KPK', lat: 34.0153, lng: 71.9747 },
  { name: 'Mansehra', province: 'KPK', lat: 34.3313, lng: 73.1980 },
  { name: 'Swabi', province: 'KPK', lat: 34.1202, lng: 72.4698 },
  // Balochistan
  { name: 'Quetta', province: 'Balochistan', lat: 30.1798, lng: 66.9750 },
  { name: 'Gwadar', province: 'Balochistan', lat: 25.1216, lng: 62.3254 },
  { name: 'Turbat', province: 'Balochistan', lat: 26.0031, lng: 63.0544 },
  { name: 'Khuzdar', province: 'Balochistan', lat: 27.8120, lng: 66.6167 },
  // AJK & Gilgit-Baltistan
  { name: 'Muzaffarabad', province: 'AJK', lat: 34.3700, lng: 73.4711 },
  { name: 'Mirpur AJK', province: 'AJK', lat: 33.1480, lng: 73.7518 },
  { name: 'Gilgit', province: 'GB', lat: 35.9208, lng: 74.3080 },
  { name: 'Skardu', province: 'GB', lat: 35.2971, lng: 75.6333 },
];

export const PAKISTAN_CITY_NAMES = PAKISTAN_CITIES.map((c) => c.name);

const toRad = (deg) => (deg * Math.PI) / 180;

export const haversineKm = (lat1, lng1, lat2, lng2) => {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

export const findNearestCity = (lat, lng) => {
  let best = PAKISTAN_CITIES[0];
  let bestDist = Infinity;
  for (const c of PAKISTAN_CITIES) {
    const d = haversineKm(lat, lng, c.lat, c.lng);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return { city: best.name, province: best.province, distanceKm: Math.round(bestDist) };
};
