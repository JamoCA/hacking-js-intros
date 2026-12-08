[out:json][timeout:120][bbox:51.33,-0.46,51.66,0.24];
(
  way[highway~"^(motorway|trunk|primary|secondary)$"];
  way[waterway=river][name="River Thames"];
);
out geom qt;
