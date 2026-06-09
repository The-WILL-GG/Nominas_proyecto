'use client'
import { useEffect, useState, useMemo } from 'react'
import { supabase } from '../lib/supabase'
import Link from 'next/link'

export default function Dashboard() {
  const [stats, setStats] = useState({ 
    empleados: 0, 
    nominaSemanal: 0, 
    activos: 0, 
    proyeccionMensual: 0,
    totalExtras: 0 
  })
  const [empleados, setEmpleados] = useState([])
  const [distribucionPuestos, setDistribucionPuestos] = useState([])
  const [busqueda, setBusqueda] = useState('') 
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    async function cargarDashboard() {
      // 1. Traemos empleados con sus puestos
      const { data: emps } = await supabase
        .from('empleados')
        .select('*, puestos(salario_base_mensual, nombre_puesto)')
      
      // 2. Traemos las incidencias activas
      const { data: incs } = await supabase
        .from('incidencias_mensuales')
        .select('*, conceptos_nomina(tipo)')

      if (emps) {
        const empleadosActivos = emps.filter(e => e.estatus)
        
        let sumaNominaReal = 0
        let sumaExtrasNetos = 0
        const mapaPuestos = {}

        const empleadosConNeto = empleadosActivos.map(emp => {
          const sueldoBase = emp.puestos?.salario_base_mensual || 0
          const susIncidencias = (incs || []).filter(i => i.empleado_id === emp.id)
          
          let extrasEsteEmpleado = 0
          susIncidencias.forEach(inc => {
            const tipo = Array.isArray(inc.conceptos_nomina) 
              ? inc.conceptos_nomina[0]?.tipo 
              : inc.conceptos_nomina?.tipo
            const tipoLimpio = tipo?.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
            
            if (tipoLimpio === 'percepcion') extrasEsteEmpleado += Number(inc.monto)
            else if (tipoLimpio === 'deduccion') extrasEsteEmpleado -= Number(inc.monto)
          })

          const netoFinal = sueldoBase + extrasEsteEmpleado
          sumaNominaReal += netoFinal
          sumaExtrasNetos += extrasEsteEmpleado

          const nombrePuesto = emp.puestos?.nombre_puesto || 'Sin Puesto'
          if (!mapaPuestos[nombrePuesto]) {
            mapaPuestos[nombrePuesto] = { nombre: nombrePuesto, total: 0, cantidad: 0 }
          }
          mapaPuestos[nombrePuesto].total += netoFinal
          mapaPuestos[nombrePuesto].cantidad += 1

          return { ...emp, sueldoNetoSemanal: netoFinal, tieneExtras: extrasEsteEmpleado !== 0 }
        })

        // Agrupación dinámica de puestos (Top 5)
        const distribucionArray = Object.values(mapaPuestos).sort((a, b) => b.total - a.total)
        const topPuestos = distribucionArray.slice(0, 5)
        const otrosPuestos = distribucionArray.slice(5)
        
        if (otrosPuestos.length > 0) {
          const totalOtros = otrosPuestos.reduce((acc, curr) => acc + curr.total, 0)
          const cantOtros = otrosPuestos.reduce((acc, curr) => acc + curr.cantidad, 0)
          topPuestos.push({ nombre: 'OTROS PUESTOS', total: totalOtros, cantidad: cantOtros, esOtros: true })
        }

        setEmpleados(empleadosConNeto)
        setDistribucionPuestos(topPuestos)
        setStats({ 
          empleados: emps.length,
          nominaSemanal: sumaNominaReal, 
          activos: empleadosActivos.length,
          proyeccionMensual: sumaNominaReal * 4,
          totalExtras: sumaExtrasNetos
        })
      }
      setCargando(false)
    }
    cargarDashboard()
  }, [])

  const empleadosFiltrados = useMemo(() => {
    return empleados.filter(e => 
      `${e.nombre} ${e.apellido} ${e.puestos?.nombre_puesto}`.toLowerCase().includes(busqueda.toLowerCase())
    ).slice(0, 10) 
  }, [busqueda, empleados])

  return (
    <div className="p-10 bg-slate-50/80 min-h-screen font-sans relative overflow-hidden">
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-indigo-50 rounded-full blur-[120px] -z-10 opacity-50"></div>

      <div className="max-w-7xl mx-auto">
        {/* Encabezado */}
        <div className="mb-12 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <h1 className="text-4xl font-black text-slate-800 tracking-tight">Dashboard General</h1>
            <p className="text-slate-500 text-lg mt-2">Control de <span className="text-indigo-600 font-bold">{stats.activos} colaboradores</span> activos hoy.</p>
          </div>
          
          <div className="flex gap-3">
            <Link href="/calculo" className="bg-slate-900 text-white px-8 py-4 rounded-2xl shadow-xl font-black text-xs uppercase tracking-widest hover:bg-indigo-600 transition-all">
              ⚡ Cerrar Nómina
            </Link>
          </div>
        </div>

        {/* Tarjetas de KPIs */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-12">
          <div className="bg-gradient-to-br from-slate-900 to-indigo-900 p-8 rounded-[2.5rem] shadow-2xl text-white md:col-span-2 relative overflow-hidden group transition-all">
            <div className="absolute top-0 right-0 p-10 opacity-10 text-9xl font-black">$$</div>
            <p className="text-indigo-300 text-[10px] font-black uppercase tracking-[0.2em] mb-4 relative z-10">Costo Semanal Real</p>
            <h2 className="text-6xl font-black tracking-tight relative z-10">${stats.nominaSemanal.toLocaleString('es-MX')}</h2>
            <div className="flex gap-4 mt-8 relative z-10">
               <div className="bg-white/10 backdrop-blur-md px-4 py-2 rounded-xl text-[10px] font-bold">Extras: ${stats.totalExtras.toLocaleString()}</div>
               {/* CAMBIO: Ahora es dinámico basado en activos */}
               <div className="bg-white/10 backdrop-blur-md px-4 py-2 rounded-xl text-[10px] font-bold underline italic">{stats.activos} registros activos</div>
            </div>
          </div>

          <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
            <p className="text-blue-500 text-[10px] font-black uppercase tracking-[0.2em] mb-4">Proyección Mensual</p>
            <h2 className="text-4xl font-black text-slate-800">${stats.proyeccionMensual.toLocaleString('es-MX')}</h2>
          </div>

          <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-emerald-50">
            <p className="text-emerald-600 text-[10px] font-black uppercase tracking-[0.2em] mb-4">Plantilla Activa</p>
            <h2 className="text-5xl font-black text-slate-800">{stats.activos}</h2>
          </div>
        </div>

        {/* Gráfica de Distribución */}
        {!cargando && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-12">
            <div className="lg:col-span-2 bg-white/60 backdrop-blur-md p-10 rounded-[3rem] border border-white">
              <h3 className="text-xl font-black text-slate-800 mb-8 uppercase tracking-tighter">Inversión por Departamento</h3>
              <div className="space-y-6">
                {distribucionPuestos.map((p, i) => (
                  <div key={i}>
                    <div className="flex justify-between text-[10px] font-black uppercase mb-2">
                      <span className={p.esOtros ? "text-indigo-500" : "text-slate-500"}>{p.nombre} ({p.cantidad})</span>
                      <span className="text-slate-900">${p.total.toLocaleString()}</span>
                    </div>
                    <div className="w-full bg-slate-100 h-2.5 rounded-full">
                      <div 
                        className={`h-full rounded-full transition-all duration-1000 ${p.esOtros ? 'bg-slate-400' : 'bg-indigo-600'}`}
                        style={{ width: `${(p.total / stats.nominaSemanal) * 100}%` }}
                      ></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            
            <div className="bg-indigo-600 p-10 rounded-[3rem] text-white flex flex-col justify-center relative overflow-hidden">
                <div className="absolute -top-10 -right-10 text-[120px] opacity-10">📈</div>
                <span className="text-[10px] font-black uppercase opacity-60 mb-4 tracking-widest">Resumen de Datos</span>
                <p className="text-3xl font-bold leading-tight relative z-10">Se están analizando {stats.activos} contratos activos en tiempo real.</p>
                <div className="mt-8 pt-8 border-t border-white/20 relative z-10">
                    <p className="text-[10px] font-black uppercase opacity-60">Base de Datos</p>
                    <p className="font-mono text-sm">Sincronización completa</p>
                </div>
            </div>
          </div>
        )}

        {/* Tabla con Buscador Dinámico */}
        <div className="bg-white rounded-[3rem] shadow-xl border border-slate-100 overflow-hidden p-10">
          <div className="mb-10 flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="w-full md:w-1/2">
              <h3 className="text-2xl font-black text-slate-800 tracking-tight">Colaboradores Activos</h3>
              <div className="mt-4 relative">
                {/* CAMBIO: Placeholder ahora es genérico */}
                <input 
                  type="text"
                  placeholder="Buscar colaborador o puesto..."
                  className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 text-sm font-medium focus:ring-2 focus:ring-indigo-500 transition-all outline-none"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                />
                <span className="absolute right-6 top-4 opacity-20 text-xl">🔍</span>
              </div>
            </div>
            <Link href="/registro" className="text-xs font-bold bg-slate-100 px-6 py-3 rounded-xl hover:bg-slate-200 transition-all uppercase tracking-widest">Ver Todos los Registros</Link>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left border-separate border-spacing-y-3">
              <thead>
                <tr className="text-[10px] uppercase text-slate-400 font-black tracking-[0.2em]">
                  <th className="pb-4 pl-6">Colaborador</th>
                  <th className="pb-4">Puesto</th>
                  <th className="pb-4">Estado Extras</th>
                  <th className="pb-4 text-right pr-6">Neto Semanal</th>
                </tr>
              </thead>
              <tbody>
                {empleadosFiltrados.map(e => (
                  <tr key={e.id} className="bg-slate-50/50 hover:bg-white hover:shadow-md transition-all rounded-2xl">
                    <td className="p-4 font-bold text-slate-700 rounded-l-2xl flex items-center gap-4">
                        <div className="w-10 h-10 bg-white shadow-sm text-indigo-600 rounded-full flex items-center justify-center font-black text-xs">
                            {e.nombre.charAt(0)}{e.apellido.charAt(0)}
                        </div>
                        <div className="flex flex-col">
                          <span className="text-sm">{e.nombre} {e.apellido}</span>
                          <span className="text-[9px] text-slate-400 uppercase font-black">{e.rfc_curp || 'S/N'}</span>
                        </div>
                    </td>
                    <td className="p-4">
                        <span className="text-[10px] font-black text-slate-500 uppercase">{e.puestos?.nombre_puesto}</span>
                    </td>
                    <td className="p-4">
                        <div className="flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full ${e.tieneExtras ? 'bg-emerald-500 animate-pulse' : 'bg-slate-200'}`}></span>
                          <span className="text-[10px] font-bold text-slate-400 uppercase">{e.tieneExtras ? 'Con Incidencias' : 'Base'}</span>
                        </div>
                    </td>
                    <td className="p-4 font-mono font-black text-slate-700 rounded-r-2xl text-right pr-6">
                        ${e.sueldoNetoSemanal?.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {empleadosFiltrados.length === 0 && !cargando && (
              <div className="text-center py-20 text-slate-300 text-xs font-black uppercase tracking-widest">No hay resultados para tu búsqueda</div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}