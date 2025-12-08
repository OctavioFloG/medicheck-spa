import { useEffect, useState } from 'react';
import { supabase } from './supabaseClient';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
  BarChart,
  Bar,
} from 'recharts';

function App() {
  const [view, setView] = useState('pacientes');
  const [pacientes, setPacientes] = useState([]);
  const [mediciones, setMediciones] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [tarjetaUid, setTarjetaUid] = useState('');
  const [temperatura, setTemperatura] = useState('');
  const [ritmoCardiaco, setRitmoCardiaco] = useState('');
  const [stats, setStats] = useState({ pacientesCount: 0, medicionesCount: 0 });
  const [nuevoNombre, setNuevoNombre] = useState('');
  const [nuevoUid, setNuevoUid] = useState('');

  // datos para gráficas
  const [tempByDate, setTempByDate] = useState([]);
  const [medicionesByPaciente, setMedicionesByPaciente] = useState([]);

  const loadPacientes = async () => {
    const { data, error } = await supabase
      .from('pacientes')
      .select('id, nombre, tarjeta_uid')
      .order('id', { ascending: true });

    if (error) {
      setError(error.message);
      setPacientes([]);
    } else {
      setPacientes(data || []);
    }
  };

  const loadMediciones = async () => {
    const { data, error } = await supabase
      .from('mediciones')
      .select('id, tarjeta_uid, temperatura, ritmo_cardiaco, creado_en')
      .order('creado_en', { ascending: false })
      .limit(200);

    if (error) {
      setError(error.message);
      setMediciones([]);
      setTempByDate([]);
      setMedicionesByPaciente([]);
    } else {
      const rows = data || [];
      setMediciones(rows);

      // 1) Promedio de temperatura por día
      const byDate = {};
      rows.forEach((m) => {
        const day = new Date(m.creado_en).toISOString().slice(0, 10);
        if (!byDate[day]) byDate[day] = { totalTemp: 0, count: 0 };
        byDate[day].totalTemp += m.temperatura;
        byDate[day].count += 1;
      });
      const tempData = Object.entries(byDate)
        .sort((a, b) => (a[0] < b[0] ? -1 : 1))
        .map(([date, v]) => ({
          date,
          avgTemp: v.totalTemp / v.count,
        }));
      setTempByDate(tempData);

      // 2) Mediciones por paciente (tarjeta_uid)
      const byPatient = {};
      rows.forEach((m) => {
        if (!byPatient[m.tarjeta_uid]) byPatient[m.tarjeta_uid] = 0;
        byPatient[m.tarjeta_uid] += 1;
      });
      const patientData = Object.entries(byPatient)
        .map(([uid, count]) => ({ uid, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);
      setMedicionesByPaciente(patientData);
    }
  };

  const getDashboardStats = async () => {
    const [
      { count: pacientesCount, error: pacientesErr },
      { count: medicionesCount, error: medicionesErr },
    ] = await Promise.all([
      supabase.from('pacientes').select('*', { count: 'exact', head: true }),
      supabase.from('mediciones').select('*', { count: 'exact', head: true }),
    ]);

    if (pacientesErr || medicionesErr) {
      throw pacientesErr || medicionesErr;
    }

    return {
      pacientesCount: pacientesCount || 0,
      medicionesCount: medicionesCount || 0,
    };
  };

  const saveMedicion = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { error } = await supabase.from('mediciones').insert({
      tarjeta_uid: tarjetaUid.trim(),
      temperatura: parseFloat(temperatura),
      ritmo_cardiaco: parseInt(ritmoCardiaco, 10),
    });

    if (error) {
      setError(error.message);
    } else {
      setTarjetaUid('');
      setTemperatura('');
      setRitmoCardiaco('');
      await loadMediciones();
      const updatedStats = await getDashboardStats();
      setStats(updatedStats);
    }
    setLoading(false);
  };

  const savePaciente = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { error } = await supabase.from('pacientes').insert({
      nombre: nuevoNombre.trim(),
      tarjeta_uid: nuevoUid.trim(),
    });

    if (error) {
      setError(error.message);
    } else {
      setNuevoNombre('');
      setNuevoUid('');
      await loadPacientes(); // refresca la tabla
      const updatedStats = await getDashboardStats(); // actualiza cards
      setStats(updatedStats);
    }

    setLoading(false);
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);

        const [, , newStats] = await Promise.all([
          loadPacientes(),
          loadMediciones(),
          getDashboardStats(),
        ]);

        setStats(newStats);
      } catch (err) {
        setError(err.message || 'Error al cargar el dashboard');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  return (
    <div className="dashboard">
      <aside className="sidebar">
        <h2>Medicheck</h2>
        <button
          className={view === 'pacientes' ? 'active' : ''}
          onClick={() => setView('pacientes')}
        >
          Pacientes
        </button>
        <button
          className={view === 'mediciones' ? 'active' : ''}
          onClick={() => setView('mediciones')}
        >
          Mediciones
        </button>
      </aside>

      <main className="main">
        <header className="topbar">
          <h1>MEDICHECK</h1>
        </header>

        {error && <div className="error">Error: {error}</div>}
        {loading && <div className="loading">Cargando...</div>}

        <section className="cards">
          <div className="card">
            <h3>Pacientes registrados</h3>
            <p className="card-number">{stats.pacientesCount}</p>
          </div>
          <div className="card">
            <h3>Mediciones totales</h3>
            <p className="card-number">{stats.medicionesCount}</p>
          </div>
        </section>

        <section className="charts">
          <div className="chart-card">
            <h3>Tendencia de temperatura (promedio por día)</h3>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={tempByDate}>
                <CartesianGrid stroke="#1f2937" strokeDasharray="3 3" />
                <XAxis dataKey="date" stroke="#9ca3af" />
                <YAxis stroke="#9ca3af" />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="avgTemp"
                  stroke="#22c55e"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="chart-card">
            <h3>Mediciones por paciente (Top 10)</h3>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={medicionesByPaciente}>
                <CartesianGrid stroke="#1f2937" strokeDasharray="3 3" />
                <XAxis dataKey="uid" stroke="#9ca3af" />
                <YAxis stroke="#9ca3af" />
                <Tooltip />
                <Bar dataKey="count" fill="#38bdf8" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {view === 'pacientes' && (
          <section className="panel">
            <h2>Pacientes</h2>

            <form onSubmit={savePaciente} className="form form-inline">
              <input
                placeholder="Nombre del paciente"
                value={nuevoNombre}
                onChange={(e) => setNuevoNombre(e.target.value)}
                required
              />
              <input
                placeholder="Tarjeta UID"
                value={nuevoUid}
                onChange={(e) => setNuevoUid(e.target.value)}
                required
              />
              <button type="submit" disabled={loading}>
                Registrar paciente
              </button>
            </form>

            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Nombre</th>
                  <th>Tarjeta UID</th>
                </tr>
              </thead>
              <tbody>
                {pacientes.map((p) => (
                  <tr key={p.id}>
                    <td>{p.id}</td>
                    <td>{p.nombre}</td>
                    <td>{p.tarjeta_uid}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {view === 'mediciones' && (
          <section className="panel">
            <div>
              <h2>Registrar medición</h2>
              <form onSubmit={saveMedicion} className="form">
                <input
                  placeholder="Tarjeta UID"
                  value={tarjetaUid}
                  onChange={(e) => setTarjetaUid(e.target.value)}
                  required
                />
                <input
                  type="number"
                  step="0.1"
                  placeholder="Temperatura"
                  value={temperatura}
                  onChange={(e) => setTemperatura(e.target.value)}
                  required
                />
                <input
                  type="number"
                  placeholder="Ritmo cardíaco"
                  value={ritmoCardiaco}
                  onChange={(e) => setRitmoCardiaco(e.target.value)}
                  required
                />
                <button type="submit" disabled={loading}>
                  Guardar
                </button>
              </form>
            </div>
            <div>
              <h3>Últimas mediciones</h3>
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Tarjeta UID</th>
                    <th>Temperatura</th>
                    <th>Ritmo cardíaco</th>
                    <th>Fecha</th>
                  </tr>
                </thead>
                <tbody>
                  {mediciones.map((m) => (
                    <tr key={m.id}>
                      <td>{m.id}</td>
                      <td>{m.tarjeta_uid}</td>
                      <td>{m.temperatura}</td>
                      <td>{m.ritmo_cardiaco}</td>
                      <td>{new Date(m.creado_en).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

export default App;
