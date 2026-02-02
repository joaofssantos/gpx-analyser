from fastapi import FastAPI, UploadFile, File
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
import gpxpy
from typing import List, Dict
from pathlib import Path
from climbing import detect_climbs, summarize

app = FastAPI(title="GPX Climb Analyzer", version="0.1.0")

# Configurar CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def parse_gpx(file_bytes: bytes) -> List[Dict[str, float]]:
    gpx = gpxpy.parse(file_bytes.decode('utf-8', errors='ignore'))
    points = []
    for track in gpx.tracks:
        for segment in track.segments:
            for p in segment.points:
                if p.elevation is None:
                    continue
                points.append({'lat': p.latitude, 'lon': p.longitude, 'elevation': p.elevation})
    return points


@app.post('/upload-gpx')
async def upload_gpx(file: UploadFile = File(...)):
    try:
        content = await file.read()
        points = parse_gpx(content)
        if not points:
            return JSONResponse({'error': 'No points with elevation found.'}, status_code=400)

        climbs = detect_climbs(points)
        summary = summarize(points, climbs)

        # Build series for chart
        distance_acc = 0.0
        series = []
        for i in range(len(points)):
            if i > 0:
                from climbing import haversine
                distance_acc += haversine(points[i - 1]['lat'], points[i - 1]['lon'], points[i]['lat'], points[i]['lon'])
            series.append({'d_m': round(distance_acc, 1), 'elev_m': round(points[i]['elevation'], 1)})
        
        # Add km start and end to climbs
        for climb in climbs:
            climb['km_start'] = round(series[climb['start_index']]['d_m'] / 1000, 2)
            climb['km_end'] = round(series[climb['end_index']]['d_m'] / 1000, 2)

        return {
            'summary': summary,
            'climbs': climbs,
            'points': points,
            'altimetry_series': series
        }
    except Exception as e:
        return JSONResponse({'error': str(e)}, status_code=500)


@app.get('/api/')
async def root():
    return {'message': 'GPX Climb Analyzer API. POST /upload-gpx with a GPX file.'}


# Montar arquivos estáticos por último (deve ser a última rota) usando caminho absoluto
static_dir = Path(__file__).parent / "static"
app.mount("/", StaticFiles(directory=str(static_dir), html=True), name="static")
