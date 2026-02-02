import gpxpy
from climbing import detect_climbs

with open('samples/Barueri_até_o_pedagio_de_Itu.gpx', 'rb') as f:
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
        print(f"{'#':<3} {'Cat':<6} {'Distância':<12} {'Ganho':<10} {'Gradiente'}")
        print("-" * 50)
        for i, c in enumerate(climbs, 1):
            print(f"{i:<3} {c['category']:<6} {c['distance_m']/1000:.2f}km{'':<6} +{c['elevation_gain_m']}m{'':<5} {c['avg_gradient_pct']}%")
        
        # Estatísticas por categoria
        cats = {}
        for c in climbs:
            cat = c['category']
            cats[cat] = cats.get(cat, 0) + 1
        
        print(f"\n{'='*50}")
        print("Resumo por categoria:")
        for cat in ['HC', '1', '2', '3', '4', 'Geral']:
            if cat in cats:
                print(f"  Cat {cat}: {cats[cat]} subida(s)")
    else:
        print("Nenhuma subida detectada!")
