import gpxpy
from climbing import detect_climbs

with open('samples/test_multiple_climbs.gpx', 'rb') as f:
    gpx = gpxpy.parse(f)
    points = []
    for track in gpx.tracks:
        for segment in track.segments:
            for p in segment.points:
                if p.elevation is None:
                    continue
                points.append({'lat': p.latitude, 'lon': p.longitude, 'elevation': p.elevation})
    
    print(f"Total de pontos: {len(points)}")
    climbs = detect_climbs(points)
    print(f"Total de subidas detectadas: {len(climbs)}\n")
    
    if climbs:
        print("Subidas detectadas:")
        for i, c in enumerate(climbs, 1):
            print(f"{i}. Cat {c['category']:5s} - {c['distance_m']/1000:.2f}km, +{c['elevation_gain_m']}m, {c['avg_gradient_pct']}%")
    else:
        print("Nenhuma subida detectada!")
