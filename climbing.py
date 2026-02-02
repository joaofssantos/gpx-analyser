import math
from typing import List, Dict, Any

EARTH_RADIUS = 6371000.0  # meters


def haversine(lat1, lon1, lat2, lon2):
    """Return distance in meters between two lat/lon points."""
    lat1, lon1, lat2, lon2 = map(math.radians, [lat1, lon1, lat2, lon2])
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    a = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return EARTH_RADIUS * c


def smooth(values: List[float], window: int = 5) -> List[float]:
    if window <= 1 or window >= len(values):
        return values
    out = []
    half = window // 2
    for i in range(len(values)):
        start = max(0, i - half)
        end = min(len(values), i + half + 1)
        out.append(sum(values[start:end]) / (end - start))
    return out


def detect_climbs(points: List[Dict[str, float]], min_gain_m: float = 5.0, min_length_m: float = 50.0) -> List[Dict[str, Any]]:
    """Detect continuous climbing segments.

    A climb starts when gradient becomes > 1% and continues while net elevation does not drop > 10 m
    and negative gradient does not persist > 3 consecutive segments. Ends when conditions violated.
    Filters by minimum gain and length.
    """
    climbs = []
    if len(points) < 2:
        return climbs

    elevations = [p['elevation'] for p in points]
    elevations_sm = smooth(elevations, 7)

    in_climb = False
    start_idx = 0
    last_high = elevations_sm[0]
    negative_run = 0

    for i in range(1, len(points)):
        gain = elevations_sm[i] - elevations_sm[i - 1]
        dist = haversine(points[i - 1]['lat'], points[i - 1]['lon'], points[i]['lat'], points[i]['lon'])
        gradient = (gain / dist * 100) if dist > 0 else 0

        if not in_climb and gradient > 1.0:
            in_climb = True
            start_idx = i - 1
            last_high = elevations_sm[i]
            negative_run = 0
            continue

        if in_climb:
            if elevations_sm[i] > last_high:
                last_high = elevations_sm[i]
            if gain < 0:
                negative_run += 1
            else:
                negative_run = 0
            # end conditions - terminamos a subida se houver queda significativa OU descida persistente
            if (last_high - elevations_sm[i] > 5.0 and negative_run >= 2) or i == len(points) - 1:
                end_idx = i
                # compute metrics
                length_m = 0.0
                elev_gain = elevations_sm[end_idx] - elevations_sm[start_idx]
                for j in range(start_idx + 1, end_idx + 1):
                    length_m += haversine(points[j - 1]['lat'], points[j - 1]['lon'], points[j]['lat'], points[j]['lon'])
                if elev_gain > 0 and length_m >= min_length_m and elev_gain >= min_gain_m:
                    avg_grad = elev_gain / length_m * 100
                    cat = categorize_climb(length_m, avg_grad)
                    climbs.append({
                        'start_index': start_idx,
                        'end_index': end_idx,
                        'distance_m': round(length_m, 1),
                        'elevation_gain_m': round(elev_gain, 1),
                        'avg_gradient_pct': round(avg_grad, 2),
                        'category': cat
                    })
                in_climb = False
                negative_run = 0
    return climbs


def categorize_climb(length_m: float, avg_grad_pct: float) -> str:
    """Retorna categoria mantendo referência e rotulando gerais.

    Categorias de referência (somente quando ambas condições atendidas):
    HC:   >15 km & >8%
    1:    8–15 km & 8–10% (se >10% e <15 km mantém 1)
    2:    5–8 km & 6–10%
    3:    2–4 km & 5–8%
    4:    1–2 km & 4–6%

    Caso não entre em nenhuma categoria:
    - Se km > 3 => 'Geral - longa'
    - Caso contrário => 'Geral'
    """
    km = length_m / 1000.0
    if km > 15 and avg_grad_pct > 8:
        return 'HC'
    if 8 <= km <= 15 and avg_grad_pct >= 8:
        return '1'
    if 5 <= km < 8 and avg_grad_pct >= 6:
        return '2'
    if 2 <= km < 4 and avg_grad_pct >= 5:
        return '3'
    if 1 <= km < 2 and avg_grad_pct >= 4:
        return '4'
    if km > 3:
        return 'Geral - longa'
    return 'Geral'


def summarize(points: List[Dict[str, float]], climbs: List[Dict[str, Any]]) -> Dict[str, Any]:
    total_dist = 0.0
    total_gain = 0.0
    for i in range(1, len(points)):
        d = haversine(points[i - 1]['lat'], points[i - 1]['lon'], points[i]['lat'], points[i]['lon'])
        total_dist += d
        diff = points[i]['elevation'] - points[i - 1]['elevation']
        if diff > 0:
            total_gain += diff
    return {
        'total_distance_km': round(total_dist / 1000.0, 2),
        'total_elevation_gain_m': round(total_gain, 1),
        'climb_count': len(climbs)
    }
