'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import jsPDF from 'jspdf'

export default function PantallaCalculo() {
  const [vista, setVista] = useState('calculo')
  const [nominas, setNominas] = useState([])
  const [historial, setHistorial] = useState([])
  const [busqueda, setBusqueda] = useState('')
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [mostrarRecordatorio, setMostrarRecordatorio] = useState(false)

  const [fechaInicio, setFechaInicio] = useState('')
  const [fechaFin, setFechaFin] = useState('')

  useEffect(() => {
    const hoy = new Date()
    const lunes = new Date(hoy.setDate(hoy.getDate() - hoy.getDay() + 1)).toISOString().split('T')[0]
    const proxLunes = new Date(hoy.setDate(hoy.getDate() + 6)).toISOString().split('T')[0]
    setFechaInicio(lunes)
    setFechaFin(proxLunes)

    const diaSemana = new Date().getDay()
    if (diaSemana === 0 || diaSemana === 6) {
      setMostrarRecordatorio(true)
    }

    async function cargarDatos() {
      setCargando(true)
      await calcularTodo()
      await obtenerHistorial()
      setCargando(false)
    }
    cargarDatos()
  }, [])

  const calcularTodo = async () => {
    try {
      const { data: empleados } = await supabase
        .from('empleados')
        .select('id, nombre, apellido, rfc_curp, puestos(salario_base_mensual, nombre_puesto)')
        .eq('estatus', true) 
      
      const { data: incidencias } = await supabase
        .from('incidencias_mensuales') 
        .select('id, empleado_id, monto, conceptos_nomina(nombre_concepto, tipo)')
      
      const resultado = (empleados || []).map(emp => {
        // --- LÓGICA DE VALIDACIÓN DE PUESTO ELIMINADO ---
        // Si el puesto no existe en la DB, emp.puestos será null.
        const tienePuesto = emp.puestos !== null;
        const sueldoBaseSemanal = tienePuesto ? Number(emp.puestos.salario_base_mensual) : 0;
        const nombreDelPuesto = tienePuesto ? emp.puestos.nombre_puesto : '⚠️ PUESTO NO ASIGNADO';

        const misIncidencias = (incidencias || []).filter(i => i.empleado_id === emp.id)
        let totalBonos = 0
        let totalDeducciones = 0

        const detalleIncidencias = misIncidencias.map(inc => {
          const rel = Array.isArray(inc.conceptos_nomina) ? inc.conceptos_nomina[0] : inc.conceptos_nomina
          const tipo = rel?.tipo?.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase() || ""
          const monto = Number(inc.monto) || 0
          
          if (tipo === 'percepcion') totalBonos += monto
          else if (tipo === 'deduccion') totalDeducciones += monto

          return {
            id: inc.id,
            nombre: rel?.nombre_concepto || 'Concepto',
            monto: monto,
            tipo: tipo
          }
        })

        return { 
          id: emp.id, 
          nombre: `${emp.nombre} ${emp.apellido}`, 
          puesto: nombreDelPuesto, 
          rfc: emp.rfc_curp || 'N/A', 
          sueldoBase: sueldoBaseSemanal, 
          totalBonos, 
          totalDeducciones, 
          incidencias: detalleIncidencias,
          neto: sueldoBaseSemanal + totalBonos - totalDeducciones 
        }
      })
      setNominas(resultado)
    } catch (error) { console.error(error) }
  }

  const totalSueldosBase = nominas.reduce((acc, n) => acc + Number(n.sueldoBase), 0);
  const totalBonosGlobal = nominas.reduce((acc, n) => acc + Number(n.totalBonos), 0);
  const totalDeduccionesGlobal = nominas.reduce((acc, n) => acc + Number(n.totalDeducciones), 0);
  const granTotalNomina = nominas.reduce((acc, n) => acc + Number(n.neto), 0);

  const eliminarError = async (idIncidencia) => {
    if (!confirm("¿Eliminar este concepto?")) return
    const { error } = await supabase.from('incidencias_mensuales').delete().eq('id', idIncidencia)
    if (error) alert("Error: " + error.message)
    else calcularTodo()
  }

  const obtenerHistorial = async () => {
    try {
      const { data, error } = await supabase
        .from('nominas_historial')
        .select('*, empleados(nombre, apellido, rfc_curp)')
        .order('fecha_emision', { ascending: false })
      if (!error) setHistorial(data)
    } catch (error) { console.error(error) }
  }

  const nominasFiltradas = nominas.filter(n => 
    n.nombre.toLowerCase().includes(busqueda.toLowerCase()) || 
    n.rfc.toLowerCase().includes(busqueda.toLowerCase())
  )

  const historialFiltrado = historial.filter(h => {
    const nombreCompleto = `${h.empleados?.nombre} ${h.empleados?.apellido}`.toLowerCase()
    const periodo = h.periodo_pago?.toLowerCase() || ""
    return nombreCompleto.includes(busqueda.toLowerCase()) || periodo.includes(busqueda.toLowerCase())
  })

  const finalizarNomina = async () => {
    if (nominas.length === 0) return alert("No hay datos para guardar.")
    const periodoSemanal = `Semana del ${fechaInicio} al ${fechaFin}`
    const confirmacion = confirm(`¿Deseas finalizar la ${periodoSemanal}?\n\nESTO REINICIARÁ LOS BONOS A CERO PARA LA PRÓXIMA SEMANA.`)
    if (!confirmacion) return

    setGuardando(true)
    try {
      const datosParaHistorial = nominas.map(n => ({
        empleado_id: n.id,
        periodo_pago: periodoSemanal,
        total_percepciones: n.sueldoBase + n.totalBonos,
        total_deducciones: n.totalDeducciones,
        sueldo_neto: n.neto,
        fecha_emision: new Date().toISOString()
      }))

      const { error: errorInsert } = await supabase.from('nominas_historial').insert(datosParaHistorial)
      if (errorInsert) throw errorInsert

      const idsEmpleados = nominas.map(n => n.id)
      const { error: errorDelete } = await supabase
        .from('incidencias_mensuales')
        .delete()
        .in('empleado_id', idsEmpleados)
      
      if (errorDelete) throw errorDelete

      alert(`✅ Nomina de la semana guardada e incidencias reiniciadas.`);
      await calcularTodo()
      await obtenerHistorial()
      setVista('historial')
      setMostrarRecordatorio(false)
    } catch (error) { 
      alert("❌ Error: " + error.message) 
    } finally { 
      setGuardando(false) 
    }
  }

  // FUNCIÓN DE DESCARGA PDF
  const descargarPDF = (n) => {
    const doc = new jsPDF()
    const nombre = n.nombre || `${n.empleados?.nombre} ${n.empleados?.apellido}`
    const periodo = n.periodo_pago || `Semana del ${fechaInicio} al ${fechaFin}`
    const rfc = n.rfc || n.empleados?.rfc_curp || 'N/A'
    const puesto = n.puesto || 'General'
    
    doc.setFillColor(30, 41, 59) 
    doc.rect(0, 0, 210, 35, 'F')
    
    doc.setTextColor(255, 255, 255)
    doc.setFontSize(22)
    doc.setFont("helvetica", "bold")
    doc.text("RECIBO DE NÓMINA", 105, 18, { align: "center" })
    
    doc.setFontSize(10)
    doc.setFont("helvetica", "normal")
    doc.text("COMPROBANTE DE PAGO SEMANAL", 105, 25, { align: "center" })

    doc.setTextColor(30, 41, 59)
    doc.setFontSize(11)
    doc.setFont("helvetica", "bold")
    doc.text("INFORMACIÓN DEL COLABORADOR", 20, 50)
    doc.setDrawColor(226, 232, 240)
    doc.line(20, 52, 190, 52) 

    doc.setFontSize(10)
    doc.setFont("helvetica", "normal")
    doc.text(`Nombre:`, 20, 62)
    doc.setFont("helvetica", "bold")
    doc.text(`${nombre}`, 45, 62)

    doc.setFont("helvetica", "normal")
    doc.text(`RFC:`, 20, 69)
    doc.setFont("helvetica", "bold")
    doc.text(`${rfc}`, 45, 69)

    doc.setFont("helvetica", "normal")
    doc.text(`Puesto:`, 110, 62)
    doc.setFont("helvetica", "bold")
    doc.text(`${puesto}`, 130, 62)

    doc.setFont("helvetica", "normal")
    doc.text(`Periodo:`, 110, 69)
    doc.setFont("helvetica", "bold")
    doc.text(`${periodo}`, 130, 69)

    let yPos = 85
    doc.setFillColor(248, 250, 252)
    doc.rect(20, yPos, 170, 10, 'F')
    doc.setDrawColor(203, 213, 225)
    doc.rect(20, yPos, 170, 10)
    
    doc.setFont("helvetica", "bold")
    doc.setTextColor(71, 85, 105)
    doc.text("DESCRIPCIÓN DEL CONCEPTO", 25, yPos + 7)
    doc.text("TIPO", 105, yPos + 7)
    doc.text("IMPORTE", 165, yPos + 7)
    
    yPos += 18
    doc.setFont("helvetica", "normal")
    doc.setTextColor(30, 41, 59)
    
    doc.text("Sueldo Base Semanal", 25, yPos)
    doc.text("Percepción", 105, yPos)
    doc.text(`$${Number(n.sueldoBase).toLocaleString()}`, 165, yPos)
    yPos += 10

    const incidencias = n.incidencias || []
    incidencias.forEach(inc => {
      doc.text(inc.nombre, 25, yPos)
      const esDeduccion = inc.tipo.includes('deduccion')
      
      if(esDeduccion) {
          doc.setTextColor(220, 38, 38)
          doc.text("Deducción", 105, yPos)
          doc.text(`- $${Number(inc.monto).toLocaleString()}`, 165, yPos)
      } else {
          doc.setTextColor(22, 163, 74)
          doc.text("Percepción", 105, yPos)
          doc.text(`+ $${Number(inc.monto).toLocaleString()}`, 165, yPos)
      }
      doc.setTextColor(30, 41, 59)
      yPos += 10
    })

    yPos += 5
    doc.setDrawColor(30, 41, 59)
    doc.setLineWidth(0.5)
    doc.line(120, yPos, 190, yPos)
    
    yPos += 12
    doc.setFontSize(14)
    doc.setFont("helvetica", "bold")
    doc.text("NETO A PAGAR:", 120, yPos)
    
    const netoTotal = n.neto || n.sueldo_neto || 0
    doc.text(`$${Number(netoTotal).toLocaleString()}`, 165, yPos)

    const bottomPos = 250
    doc.setLineWidth(0.1)
    doc.setDrawColor(148, 163, 184)
    doc.line(60, bottomPos, 150, bottomPos)
    
    doc.setFontSize(9)
    doc.setFont("helvetica", "normal")
    doc.setTextColor(100, 116, 139)
    doc.text("Firma de conformidad del colaborador", 105, bottomPos + 5, { align: "center" })
    
    doc.setFontSize(8)
    doc.text("Este documento es un comprobante interno de pago de nómina.", 105, bottomPos + 15, { align: "center" })

    doc.save(`Recibo_${nombre.replace(/\s+/g, '_')}.pdf`)
  }

  return (
    <div className="min-h-screen bg-slate-50/80 p-10 font-sans relative overflow-hidden">
      {mostrarRecordatorio && nominas.length > 0 && (
        <div className="fixed bottom-10 left-1/2 -translate-x-1/2 z-[100] bg-amber-500 text-white px-8 py-4 rounded-3xl shadow-2xl flex items-center gap-4 animate-bounce border-4 border-white">
          <span className="text-2xl">⚠️</span>
          <p className="font-black text-xs uppercase tracking-widest">¡Fin de semana detectado! No olvides Finalizar la Semana para limpiar bonos.</p>
          <button onClick={() => setMostrarRecordatorio(false)} className="bg-white/20 hover:bg-white/40 p-1 rounded-full text-[10px]">✕</button>
        </div>
      )}

      <div className="max-w-7xl mx-auto relative z-10">
        <div className="flex flex-col md:flex-row justify-between items-end mb-16 gap-6">
          <div className="text-left">
             <h1 className="text-5xl font-black text-slate-900 tracking-tighter mb-2">Nómina Semanal</h1>
             <p className="text-slate-500 font-medium italic">Gestión de pagos y reinicio de incidencias.</p>
          </div>

          <div className="bg-white p-2 rounded-[2rem] shadow-xl flex border border-white">
            <button onClick={() => setVista('calculo')} className={`px-8 py-3 rounded-[1.5rem] font-black text-xs uppercase tracking-widest transition-all ${vista === 'calculo' ? 'bg-slate-900 text-white shadow-lg' : 'text-slate-400 hover:text-slate-600'}`}>Cálculo Actual</button>
            <button onClick={() => setVista('historial')} className={`px-8 py-3 rounded-[1.5rem] font-black text-xs uppercase tracking-widest transition-all ${vista === 'historial' ? 'bg-slate-900 text-white shadow-lg' : 'text-slate-400 hover:text-slate-600'}`}>Ver Historial</button>
          </div>
        </div>

        {cargando ? (
          <div className="flex flex-col items-center justify-center py-32 font-black text-slate-400 animate-pulse uppercase tracking-[0.3em]">Cargando Sistema...</div>
        ) : (
          <>
            <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-4 bg-white/50 p-6 rounded-[2.5rem] border border-white shadow-sm">
              <div className="flex flex-wrap gap-4 items-center">
                <div className="relative">
                  <span className="absolute left-5 top-1/2 -translate-y-1/2 opacity-30">🔍</span>
                  <input 
                    type="text" 
                    placeholder="Buscar empleado o RFC..." 
                    value={busqueda} 
                    onChange={(e) => setBusqueda(e.target.value)} 
                    className="pl-12 pr-6 py-3 bg-white border-none rounded-2xl font-bold text-slate-600 shadow-sm focus:ring-2 focus:ring-indigo-400 w-64 text-sm" 
                  />
                </div>
                {vista === 'calculo' && (
                  <>
                    <div className="flex flex-col">
                      <span className="text-[9px] font-black text-slate-400 uppercase ml-2">Desde</span>
                      <input type="date" value={fechaInicio} onChange={e => setFechaInicio(e.target.value)} className="bg-white border-none rounded-xl font-bold text-xs shadow-sm" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[9px] font-black text-slate-400 uppercase ml-2">Hasta</span>
                      <input type="date" value={fechaFin} onChange={e => setFechaFin(e.target.value)} className="bg-white border-none rounded-xl font-bold text-xs shadow-sm" />
                    </div>
                  </>
                )}
              </div>
              
              {vista === 'calculo' && (
                <button 
                  onClick={finalizarNomina}
                  disabled={guardando || nominas.length === 0}
                  className={`px-10 py-4 rounded-[2rem] font-black flex items-center gap-3 shadow-2xl transition-all active:scale-95 ${
                    guardando ? 'bg-slate-400 cursor-not-allowed' : 'bg-indigo-600 hover:bg-slate-900 text-white shadow-indigo-100'
                  }`}
                >
                  {guardando ? 'Guardando...' : '🔒 Finalizar Semana'}
                </button>
              )}
            </div>

            {vista === 'calculo' && nominas.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-12 animate-in fade-in slide-in-from-top-4 duration-700">
                <div className="bg-white p-8 rounded-[2.5rem] border border-white shadow-sm">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Sueldos Base</p>
                  <p className="text-2xl font-black text-slate-700">${totalSueldosBase.toLocaleString()}</p>
                </div>
                <div className="bg-white p-8 rounded-[2.5rem] border border-white shadow-sm">
                  <p className="text-[10px] font-black text-emerald-400 uppercase tracking-widest mb-1">Total Bonos (+)</p>
                  <p className="text-2xl font-black text-emerald-600">${totalBonosGlobal.toLocaleString()}</p>
                </div>
                <div className="bg-white p-8 rounded-[2.5rem] border border-white shadow-sm">
                  <p className="text-[10px] font-black text-red-400 uppercase tracking-widest mb-1">Total Deducciones (-)</p>
                  <p className="text-2xl font-black text-red-600">${totalDeduccionesGlobal.toLocaleString()}</p>
                </div>
                <div className="bg-slate-900 p-8 rounded-[2.5rem] shadow-xl shadow-indigo-200 border border-indigo-500/20 relative overflow-hidden group">
                  <div className="absolute -right-4 -top-4 text-6xl opacity-10 group-hover:scale-110 transition-transform duration-500">💰</div>
                  <p className="text-[10px] font-black text-indigo-300 uppercase tracking-widest mb-1 relative z-10">Total a Pagar Semana</p>
                  <p className="text-3xl font-black text-white relative z-10">${granTotalNomina.toLocaleString()}</p>
                </div>
              </div>
            )}

            {vista === 'calculo' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
                {nominasFiltradas.length > 0 ? nominasFiltradas.map((n) => (
                  <div key={n.id} className="bg-white border border-white rounded-[3rem] p-10 shadow-[0_30px_60px_-15px_rgba(0,0,0,0.08)] hover:shadow-[0_40px_80px_-20px_rgba(79,70,229,0.15)] transition-all duration-500 flex flex-col justify-between group">
                    <div>
                      <div className="flex justify-between items-start mb-8">
                        <div>
                          <h3 className="text-xl font-black text-slate-800 uppercase leading-tight group-hover:text-indigo-600 transition-colors">{n.nombre}</h3>
                          {/* El nombre del puesto cambia de color si es un aviso de error */}
                          <p className={`text-[11px] font-black uppercase tracking-[0.2em] mt-2 ${n.sueldoBase === 0 ? 'text-red-500' : 'text-indigo-400'}`}>{n.puesto}</p>
                        </div>
                        <span className="bg-slate-50 text-slate-400 text-[10px] px-4 py-2 rounded-2xl font-black border border-slate-100">{n.rfc}</span>
                      </div>

                      <div className="space-y-4 mb-6 text-xs font-bold">
                        <div className="flex justify-between text-slate-400 uppercase tracking-tighter"><span>Sueldo Base (7d)</span><span className={`font-black ${n.sueldoBase === 0 ? 'text-red-600' : 'text-slate-700'}`}>${n.sueldoBase.toLocaleString()}</span></div>
                        <div className="space-y-2 max-h-40 overflow-y-auto pr-2 custom-scrollbar">
                          {n.incidencias.map(inc => (
                            <div key={inc.id} className={`flex justify-between items-center p-3 rounded-2xl border border-transparent hover:border-slate-100 transition-all group/item ${inc.tipo === 'percepcion' ? 'bg-emerald-50/50 text-emerald-700' : 'bg-red-50/50 text-red-600'}`}>
                              <div className="flex items-center gap-2">
                                <button onClick={() => eliminarError(inc.id)} className="opacity-0 group-hover/item:opacity-100 bg-white text-red-500 p-1 rounded-lg shadow-sm hover:scale-110 transition-all">🗑️</button>
                                <span className="uppercase font-black text-[10px]">{inc.nombre}</span>
                              </div>
                              <span className="font-black">{inc.tipo === 'percepcion' ? '+' : '-'}${inc.monto.toLocaleString()}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="bg-gradient-to-br from-slate-900 to-indigo-900 p-8 rounded-[2.5rem] mb-8 text-center">
                        <p className="text-[10px] font-black text-indigo-300 uppercase mb-2 tracking-[0.2em]">Neto a Pagar</p>
                        <p className="text-4xl font-black text-white tracking-tighter">${n.neto.toLocaleString()}</p>
                      </div>
                      <button onClick={() => descargarPDF(n)} className="w-full bg-white border-2 border-slate-100 text-slate-700 font-black py-5 rounded-[2rem] hover:bg-slate-900 hover:text-white transition-all shadow-sm">📥 Descargar Recibo</button>
                    </div>
                  </div>
                )) : <p className="col-span-full text-center py-20 font-black text-slate-300 uppercase tracking-widest">No se encontraron empleados con ese nombre.</p>}
              </div>
            ) : (
              <div className="bg-white rounded-[3rem] shadow-[0_30px_60px_-15px_rgba(0,0,0,0.05)] border border-white overflow-hidden">
                <div className="p-10 border-b border-slate-50 flex justify-between items-center bg-slate-50/30">
                    <h2 className="text-2xl font-black text-slate-800 tracking-tight">Historial de Semanas Pagadas</h2>
                    <div className="text-xs font-black text-indigo-500 uppercase tracking-widest bg-indigo-50 px-4 py-2 rounded-full">{historialFiltrado.length} Registros</div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-900 text-white text-[10px] font-black tracking-widest uppercase">
                        <th className="p-8">Colaborador</th>
                        <th className="p-8 text-center">Periodo Semanal</th>
                        <th className="p-8 text-center">Neto Pagado</th>
                        <th className="p-8 text-center">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {historialFiltrado.map((h) => (
                        <tr key={h.id} className="hover:bg-slate-50/80 transition-colors group">
                          <td className="p-8">
                            <p className="font-black text-slate-800 uppercase text-sm">{h.empleados?.nombre} {h.empleados?.apellido}</p>
                            <p className="text-[10px] font-bold text-slate-400">{h.empleados?.rfc_curp}</p>
                          </td>
                          <td className="p-8 text-center font-bold text-slate-600 text-xs">{h.periodo_pago}</td>
                          <td className="p-8 text-center"><span className="bg-slate-900 text-white px-5 py-2 rounded-xl font-black text-xs">${h.sueldo_neto.toLocaleString()}</span></td>
                          <td className="p-8 text-center"><button onClick={() => descargarPDF(h)} className="text-indigo-600 font-black text-[10px] uppercase tracking-widest hover:text-slate-900 transition-colors underline underline-offset-4">Re-imprimir</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}