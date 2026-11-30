document.addEventListener('DOMContentLoaded', () => {
    const STORAGE_KEY = 'comunal_contable_movimientos_v1';

    // Elementos del DOM
    const form = document.getElementById('form-movimiento');
    const fechaInput = document.getElementById('fecha');
    const tipoSelect = document.getElementById('tipo');
    const categoriaSelect = document.getElementById('categoria');
    const comprobanteInput = document.getElementById('comprobante');
    const conceptoInput = document.getElementById('concepto');
    const montoInput = document.getElementById('monto');

    const listaMovimientos = document.getElementById('lista-movimientos');
    const emptyState = document.getElementById('empty-state');
    const totalIngresosEl = document.getElementById('total-ingresos');
    const totalEgresosEl = document.getElementById('total-egresos');
    const saldoActualEl = document.getElementById('saldo-actual');

    const pieTotalIngresosEl = document.getElementById('pie-total-ingresos');
    const pieTotalEgresosEl = document.getElementById('pie-total-egresos');
    const pieSaldoNetoEl = document.getElementById('pie-saldo-neto');
    const desgloseCategoriasEl = document.getElementById('desglose-categorias');

    const btnExportar = document.getElementById('btn-exportar');

    // =========================================
    // ANIMACIONES DE SCROLL (INTERSECTION OBSERVER)
    // =========================================
    const elementosAnimados = document.querySelectorAll('.reveal');

    if ('IntersectionObserver' in window) {
        const observadorScroll = new IntersectionObserver((entradas, observador) => {
            entradas.forEach(entrada => {
                if (entrada.isIntersecting) {
                    entrada.target.classList.add('is-visible');
                    observador.unobserve(entrada.target);
                }
            });
        }, {
            threshold: 0.01,
            rootMargin: '0px 0px -20px 0px'
        });

        elementosAnimados.forEach(el => observadorScroll.observe(el));
    } else {
        elementosAnimados.forEach(el => el.classList.add('is-visible'));
    }

    // =========================================
    // LÓGICA CONTABLE Y ALMACENAMIENTO LOCAL
    // =========================================
    if (fechaInput) {
        fechaInput.valueAsDate = new Date();
    }

    let movimientos = [];
    try {
        movimientos = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
        if (!Array.isArray(movimientos)) {
            movimientos = [];
        }
    } catch (err) {
        movimientos = [];
    }

    const formatearBolivares = (valor) => {
        return new Intl.NumberFormat('es-VE', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(valor);
    };

    const actualizarOpcionesCategoria = () => {
        if (!tipoSelect || !categoriaSelect) return;

        const tipo = tipoSelect.value;
        const optgroups = categoriaSelect.querySelectorAll('optgroup');

        optgroups.forEach(group => {
            const esIngreso = group.label === 'Ingresos';
            const habilitar = (tipo === 'ingreso' && esIngreso) || (tipo === 'egreso' && !esIngreso);
            group.disabled = !habilitar;
            group.hidden = !habilitar;
        });

        const primeraOpcionValida = categoriaSelect.querySelector('optgroup:not([disabled]) option');
        if (primeraOpcionValida) {
            categoriaSelect.value = primeraOpcionValida.value;
        }
    };

    const guardarDatos = () => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(movimientos));
        } catch (err) {
            // Continuar en memoria si el almacenamiento está restringido
        }
    };

    const escaparHTML = (str) => {
        const div = document.createElement('div');
        div.textContent = str ?? '';
        return div.innerHTML;
    };

    const renderizar = () => {
        if (!listaMovimientos) return;

        listaMovimientos.innerHTML = '';

        let ingresos = 0;
        let egresos = 0;
        const totalesPorCategoria = {};

        const ordenados = [...movimientos].sort((a, b) => new Date(b.fecha) - new Date(a.fecha));

        if (emptyState) {
            emptyState.style.display = ordenados.length === 0 ? 'block' : 'none';
        }

        ordenados.forEach((mov) => {
            const montoNum = Number(mov.monto) || 0;
            const esIngreso = mov.tipo === 'ingreso';
            const categoriaNombre = mov.categoria || 'Sin categoría';

            if (!totalesPorCategoria[categoriaNombre]) {
                totalesPorCategoria[categoriaNombre] = { ingresos: 0, egresos: 0 };
            }

            if (esIngreso) {
                ingresos += montoNum;
                totalesPorCategoria[categoriaNombre].ingresos += montoNum;
            } else {
                egresos += montoNum;
                totalesPorCategoria[categoriaNombre].egresos += montoNum;
            }

            const tr = document.createElement('tr');
            const etiquetaTipo = esIngreso
                ? '<span class="tag tag-ingreso">Ingreso</span>'
                : '<span class="tag tag-egreso">Egreso</span>';

            const partesFecha = String(mov.fecha || '').split('-');
            const fechaLegible = partesFecha.length === 3
                ? `${partesFecha[2]}/${partesFecha[1]}/${partesFecha[0]}`
                : escaparHTML(mov.fecha);

            tr.innerHTML = `
                <td>${fechaLegible}</td>
                <td><strong>${escaparHTML(mov.comprobante)}</strong></td>
                <td>
                    ${escaparHTML(mov.concepto)}
                    <span class="concept-sub">${escaparHTML(categoriaNombre)}</span>
                </td>
                <td>${etiquetaTipo}</td>
                <td class="text-right"><strong>${formatearBolivares(montoNum)}</strong></td>
                <td class="text-center">
                    <button type="button" class="btn-delete" data-id="${escaparHTML(mov.id)}" aria-label="Eliminar registro">Eliminar</button>
                </td>
            `;
            listaMovimientos.appendChild(tr);
        });

        const saldo = ingresos - egresos;
        const textoSaldo = `${formatearBolivares(saldo)} Bs.`;

        if (totalIngresosEl) totalIngresosEl.textContent = formatearBolivares(ingresos);
        if (totalEgresosEl) totalEgresosEl.textContent = formatearBolivares(egresos);
        if (saldoActualEl) saldoActualEl.textContent = formatearBolivares(saldo);

        if (pieTotalIngresosEl) pieTotalIngresosEl.textContent = `${formatearBolivares(ingresos)} Bs.`;
        if (pieTotalEgresosEl) pieTotalEgresosEl.textContent = `${formatearBolivares(egresos)} Bs.`;
        if (pieSaldoNetoEl) pieSaldoNetoEl.textContent = textoSaldo;

        if (desgloseCategoriasEl) {
            const claves = Object.keys(totalesPorCategoria);
            if (claves.length === 0) {
                desgloseCategoriasEl.innerHTML = '<p class="empty-msg">Sin movimientos para desglosar.</p>';
            } else {
                desgloseCategoriasEl.innerHTML = claves.map((cat) => {
                    const datos = totalesPorCategoria[cat];
                    const netoCat = datos.ingresos - datos.egresos;
                    const claseColor = netoCat >= 0 ? 'tag-ingreso' : 'tag-egreso';
                    return `
                        <div class="category-card">
                            <span class="category-name">${escaparHTML(cat)}</span>
                            <span class="tag ${claseColor} category-amount">${formatearBolivares(netoCat)} Bs.</span>
                        </div>
                    `;
                }).join('');
            }
        }
    };

    // Registrar nuevo movimiento
    if (form) {
        form.addEventListener('submit', (e) => {
            e.preventDefault();

            const monto = parseFloat(montoInput.value);
            if (isNaN(monto) || monto <= 0) {
                alert('Por favor, ingresa un monto válido mayor a cero.');
                return;
            }

            const nuevoMovimiento = {
                id: Date.now().toString(),
                fecha: fechaInput.value,
                tipo: tipoSelect.value,
                categoria: categoriaSelect.value,
                comprobante: comprobanteInput.value.trim(),
                concepto: conceptoInput.value.trim(),
                monto: monto
            };

            movimientos.push(nuevoMovimiento);
            guardarDatos();
            renderizar();

            comprobanteInput.value = '';
            conceptoInput.value = '';
            montoInput.value = '';
            comprobanteInput.focus();
        });
    }

    // Eliminar movimiento
    if (listaMovimientos) {
        listaMovimientos.addEventListener('click', (e) => {
            if (e.target.classList.contains('btn-delete')) {
                const id = e.target.getAttribute('data-id');
                if (confirm('¿Confirmas que deseas eliminar este asiento del registro auxiliar?')) {
                    movimientos = movimientos.filter(m => m.id !== id);
                    guardarDatos();
                    renderizar();
                }
            }
        });
    }

    // Exportar movimientos a CSV (una fila por movimiento + totalización al final)
    if (btnExportar) {
        btnExportar.addEventListener('click', () => {
            if (movimientos.length === 0) {
                alert('No hay registros para exportar.');
                return;
            }

            const limpiarCampoCSV = (valor) => {
                const texto = String(valor ?? '').replace(/[\r\n]+/g, ' ').trim();
                return `"${texto.replace(/"/g, '""')}"`;
            };

            const ordenadosCSV = [...movimientos].sort((a, b) => new Date(a.fecha) - new Date(b.fecha));

            let totalIngresosCSV = 0;
            let totalEgresosCSV = 0;

            const encabezados = [
                'Fecha',
                'N_Soporte',
                'Tipo',
                'Fondo_Categoria',
                'Concepto',
                'Ingreso_Bs',
                'Egreso_Bs'
            ];

            const filas = ordenadosCSV.map((m) => {
                const montoNum = Number(m.monto) || 0;
                const esIngreso = m.tipo === 'ingreso';
                const ingresoMonto = esIngreso ? montoNum : 0;
                const egresoMonto = !esIngreso ? montoNum : 0;

                totalIngresosCSV += ingresoMonto;
                totalEgresosCSV += egresoMonto;

                return [
                    limpiarCampoCSV(m.fecha),
                    limpiarCampoCSV(m.comprobante),
                    limpiarCampoCSV(esIngreso ? 'INGRESO' : 'EGRESO'),
                    limpiarCampoCSV(m.categoria),
                    limpiarCampoCSV(m.concepto),
                    limpiarCampoCSV(ingresoMonto.toFixed(2).replace('.', ',')),
                    limpiarCampoCSV(egresoMonto.toFixed(2).replace('.', ','))
                ].join(';');
            });

            const saldoCSV = totalIngresosCSV - totalEgresosCSV;

            filas.push(['', '', '', '', '', '', ''].map(limpiarCampoCSV).join(';'));

            filas.push([
                limpiarCampoCSV(''),
                limpiarCampoCSV(''),
                limpiarCampoCSV(''),
                limpiarCampoCSV(''),
                limpiarCampoCSV('TOTAL INGRESOS (Bs.)'),
                limpiarCampoCSV(totalIngresosCSV.toFixed(2).replace('.', ',')),
                limpiarCampoCSV('0,00')
            ].join(';'));

            filas.push([
                limpiarCampoCSV(''),
                limpiarCampoCSV(''),
                limpiarCampoCSV(''),
                limpiarCampoCSV(''),
                limpiarCampoCSV('TOTAL EGRESOS (Bs.)'),
                limpiarCampoCSV('0,00'),
                limpiarCampoCSV(totalEgresosCSV.toFixed(2).replace('.', ','))
            ].join(';'));

            filas.push([
                limpiarCampoCSV(''),
                limpiarCampoCSV(''),
                limpiarCampoCSV(''),
                limpiarCampoCSV(''),
                limpiarCampoCSV('SALDO DISPONIBLE (Bs.)'),
                limpiarCampoCSV(saldoCSV.toFixed(2).replace('.', ',')),
                limpiarCampoCSV('')
            ].join(';'));

            const contenidoCSV = '\uFEFF' + [encabezados.join(';'), ...filas].join('\r\n');
            const blob = new Blob([contenidoCSV], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);

            const enlace = document.createElement('a');
            const fechaHoy = new Date().toISOString().slice(0, 10);
            enlace.href = url;
            enlace.download = `Libro_Auxiliar_Comunal_${fechaHoy}.csv`;
            document.body.appendChild(enlace);
            enlace.click();
            document.body.removeChild(enlace);
            URL.revokeObjectURL(url);
        });
    }

    if (tipoSelect) {
        tipoSelect.addEventListener('change', actualizarOpcionesCategoria);
    }

    actualizarOpcionesCategoria();
    renderizar();
});