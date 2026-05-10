import { MapContainer, TileLayer, Marker, Polyline, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import { buildGraph, findNearest, astar, dijkstra } from './dijkstra'
import 'leaflet/dist/leaflet.css'
import { useEffect, useState, useRef } from 'react'

delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

const startIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-green.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41], iconAnchor: [12, 41]
})

const endIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41], iconAnchor: [12, 41]
})

const ALGORITHMS = {
  astar: {
    label: 'A* (A-Star)',
    color: '#ef4444',
    desc: 'Menggabungkan jarak aktual + estimasi ke tujuan (heuristic). Lebih cepat dari Dijkstra karena fokus ke arah tujuan.',
    complexity: 'O((V + E) log V)',
    optimal: true,
  },
  dijkstra: {
    label: 'Dijkstra',
    color: '#3b82f6',
    desc: 'Menjelajahi semua arah dari titik awal secara merata. Selalu menemukan jalur terpendek tapi lebih lambat dari A*.',
    complexity: 'O((V + E) log V)',
    optimal: true,
  }
}

function ClickHandler({ onClick }) {
  useMapEvents({ click: (e) => onClick(e.latlng) })
  return null
}

function AnimatedPolyline({ positions, color }) {
  const [displayed, setDisplayed] = useState([])
  const frameRef = useRef(null)

  useEffect(() => {
    setDisplayed([])
    if (!positions || positions.length === 0) return
    let i = 0
    const step = Math.max(1, Math.floor(positions.length / 80))
    const animate = () => {
      i += step
      if (i >= positions.length) { setDisplayed(positions); return }
      setDisplayed(positions.slice(0, i))
      frameRef.current = requestAnimationFrame(animate)
    }
    frameRef.current = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(frameRef.current)
  }, [positions])

  if (displayed.length < 2) return null
  return (
    <>
      <Polyline positions={displayed} color="#000" weight={8} opacity={0.15} />
      <Polyline positions={displayed} color={color} weight={5} opacity={0.9} />
      <Polyline positions={displayed} color="#fff" weight={2} opacity={0.4} />
    </>
  )
}

function AlgoPanel({ algoInfo }) {
  const [open, setOpen] = useState(true)
  return (
    <div style={{
      position: 'fixed', bottom: '80px', right: open ? '20px' : '-220px',
      zIndex: 9998, transition: 'right 0.3s ease',
    }}>
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          position: 'absolute', left: '-36px', top: '10px',
          background: algoInfo.color, color: 'white',
          border: 'none', borderRadius: '8px 0 0 8px',
          width: '36px', height: '36px', cursor: 'pointer',
          fontSize: '18px', boxShadow: '-2px 2px 8px rgba(0,0,0,0.2)',
          display: 'flex', alignItems: 'center', justifyContent: 'center'
        }}
      >
        {open ? '›' : '‹'}
      </button>
      <div style={{
        background: 'white', borderRadius: '12px', padding: '14px 16px',
        boxShadow: '0 4px 20px rgba(0,0,0,0.75)',
        width: '240px', borderLeft: `4px solid ${algoInfo.color}`
      }}>
        <div style={{ fontSize: '13px', fontWeight: 'bold', color: algoInfo.color, marginBottom: '6px' }}>
          {algoInfo.label}
        </div>
        <div style={{ fontSize: '12px', color: '#374151', lineHeight: '1.5', marginBottom: '6px' }}>
          {algoInfo.desc}
        </div>
        <div style={{ fontSize: '11px', color: '#6b7280' }}>
          Kompleksitas: <code style={{ background: '#f3f4f6', padding: '1px 4px', borderRadius: '4px' }}>{algoInfo.complexity}</code>
        </div>
        <div style={{ fontSize: '11px', color: algoInfo.optimal ? '#16a34a' : '#dc2626', marginTop: '4px' }}>
          {algoInfo.optimal ? '✅ Selalu optimal' : '⚠️ Tidak selalu optimal'}
        </div>
      </div>
    </div>
  )
}


export default function App() {
  const [nodes, setNodes] = useState([])
  const [graph, setGraph] = useState(null)
  const [start, setStart] = useState(null)
  const [end, setEnd] = useState(null)
  const [route, setRoute] = useState(null)
  const [distance, setDistance] = useState(null)
  const [duration, setDuration] = useState(null)
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState('Memuat data...')
  const [algo, setAlgo] = useState('astar')
  const [calcTime, setCalcTime] = useState(null)
  

  useEffect(() => {
    Promise.all([
      fetch('/data/nodes.json').then(r => r.json()),
      fetch('/data/edges.json').then(r => r.json())
    ]).then(([n, e]) => {
      setNodes(n)
      setGraph(buildGraph(n, e))
      setLoading(false)
      setStatus('Klik peta untuk pilih titik awal')
    })
  }, [])

  const handleReset = () => {
    setStart(null); setEnd(null)
    setRoute(null); setDistance(null)
    setDuration(null); setCalcTime(null)
    setStatus('Klik peta untuk pilih titik awal')
  }

  const handleAlgoChange = (e) => {
    setAlgo(e.target.value)
    // Reset rute kalau ganti algoritma
    setRoute(null); setDistance(null)
    setDuration(null); setCalcTime(null)
    setEnd(null)
    if (start) setStatus('Algoritma diganti! Klik peta untuk titik tujuan')
  }

  const handleMapClick = ({ lat, lng }) => {
    if (loading || !graph) return
    const nearest = findNearest(nodes, lat, lng)
    if (!start) {
      setStart(nearest)
      setRoute(null); setDistance(null); setDuration(null); setCalcTime(null)
      setStatus('Titik awal dipilih! Klik peta untuk titik tujuan')
    } else if (!end) {
      setStatus('Menghitung rute...')
      setTimeout(() => {
        const t0 = performance.now()
        const result = algo === 'astar'
          ? astar(graph.nodeMap, graph.adj, start.id, nearest.id)
          : dijkstra(graph.nodeMap, graph.adj, start.id, nearest.id)
        const t1 = performance.now()

        if (result) {
          const coords = result.path.map(id => [graph.nodeMap[id].lat, graph.nodeMap[id].lon])
          const dist = (result.distance / 1000).toFixed(2)
          setRoute(coords)
          setDistance(dist)
          setDuration(Math.ceil(dist / 40 * 60))
          setCalcTime((t1 - t0).toFixed(0))
          setStatus(`Rute ditemukan! Jarak: ${dist} km`)
        } else {
          setStatus('Rute tidak ditemukan. Coba titik lain.')
        }
        setEnd(nearest)
      }, 50)
    } else {
      setStart(nearest); setEnd(null)
      setRoute(null); setDistance(null); setDuration(null); setCalcTime(null)
      setStatus('Titik awal diperbarui! Klik untuk titik tujuan')
    }
  }

  const algoInfo = ALGORITHMS[algo]

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', fontFamily: 'sans-serif' }}>

      {/* Header */}
      <div style={{
        background: 'linear-gradient(135deg, #1e40af, #3b82f6)',
        color: 'white', padding: '10px 20px',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        boxShadow: '0 2px 8px rgba(0,0,0,0.3)', gap: '12px', flexWrap: 'wrap'
      }}>
        {/* Judul + Dropdown */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <h1 style={{ fontSize: '16px', fontWeight: 'bold', margin: 0, whiteSpace: 'nowrap' }}>
            🗺️ Pencarian Jalur Tercepat Menggunakan Algoritma
          </h1>
          <select
            value={algo}
            onChange={handleAlgoChange}
            style={{
              background: 'rgba(255,255,255,0.15)',
              color: 'white', border: '1.5px solid rgba(255,255,255,0.4)',
              borderRadius: '8px', padding: '5px 10px',
              fontSize: '13px', fontWeight: 'bold', cursor: 'pointer',
              backdropFilter: 'blur(4px)', outline: 'none'
            }}
          >
            <option value="astar" style={{ color: '#000' }}>A* (A-Star)</option>
            <option value="dijkstra" style={{ color: '#000' }}>Dijkstra</option>
          </select>
        </div>

        {/* Status */}
        <span style={{
          fontSize: '13px', background: 'rgba(255,255,255,0.2)',
          padding: '6px 14px', borderRadius: '20px',
          backdropFilter: 'blur(4px)', whiteSpace: 'nowrap'
        }}>
          {loading ? '⏳ Memuat data...' : status}
        </span>
      </div>

      {/* Loading */}
      {loading && (
        <div style={{
          position: 'absolute', inset: 0, zIndex: 9999,
          background: 'rgba(255,255,255,0.9)',
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', gap: '12px'
        }}>
          <div style={{
            width: '40px', height: '40px',
            border: '4px solid #3b82f6', borderTop: '4px solid transparent',
            borderRadius: '50%', animation: 'spin 0.8s linear infinite'
          }} />
          <p style={{ color: '#1e40af', fontWeight: 'bold' }}>Memuat data jalan Malang Raya...</p>
          <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
        </div>
      )}

      {/* Map */}
      <MapContainer
        key="malang-map"
        center={[-7.9797, 112.6304]}
        zoom={11}
        minZoom={10}
        maxZoom={18}
        maxBounds={[[-8.5, 112.0], [-7.5, 113.2]]}
        maxBoundsViscosity={1.0}
        style={{ flex: 1 }}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution="© OpenStreetMap"
        />
        <ClickHandler onClick={handleMapClick} />
        {start && <Marker position={[start.lat, start.lon]} icon={startIcon} />}
        {end && <Marker position={[end.lat, end.lon]} icon={endIcon} />}
        {route && <AnimatedPolyline positions={route} color={algoInfo.color} />}
      </MapContainer>

      {/* Info bar bawah */}
      {!loading &&  (
       <div style={{
          background: '#f0fdf4', borderTop: '2px solid #22c55e',
          padding: '10px 20px', display: 'flex', gap: '24px',
          alignItems: 'center', flexWrap: 'wrap'
        }}>
          <span>✅ <b>Jarak:</b> {distance ? `${distance} km` : '-'}</span>
          <span>⏱️ <b>Estimasi:</b> {duration ? `~${duration} menit` : '-'}</span>
          <span>⚡ <b>Waktu hitung:</b> {calcTime ? `${calcTime} ms` : '-'}</span>
          <span style={{ color: '#6b7280', fontSize: '13px' }}>Klik peta untuk ganti titik awal</span>
        </div>
      )}

      
            {/* Panel info algoritma kanan bawah */}
     {!loading && <AlgoPanel algoInfo={algoInfo} />}


      {/* Tombol Batalkan */}
      {start && !end && (
        <button
          onClick={handleReset}
          style={{
            position: 'fixed', bottom: '30px', left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 9999, background: '#ef4444',
            color: 'white', border: 'none',
            borderRadius: '50px', padding: '12px 28px',
            fontSize: '14px', fontWeight: 'bold', cursor: 'pointer',
            boxShadow: '0 4px 15px rgba(239,68,68,0.5)',
            transition: 'transform 0.2s, box-shadow 0.2s',
          }}
          onMouseEnter={e => { e.currentTarget.style.transform = 'translateX(-50%) scale(1.05)' }}
          onMouseLeave={e => { e.currentTarget.style.transform = 'translateX(-50%) scale(1)' }}
        >
          ✕ Batalkan Pilihan
        </button>
      )}
    </div>
  )
}