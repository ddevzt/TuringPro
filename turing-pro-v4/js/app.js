// js/app.js
import { Storage } from './storage.js';

// --- ESTADO DA APLICAÇÃO ---
let materias = Storage.getMaterias();
let sessoes = Storage.getSessoes();
let meuGrafico = null;

// Variáveis do Cronómetro / Pomodoro
let cronometroAtivo = false;
let isPomodoro = false;
let tempoSegundos = 0;
let intervaloID = null;

// Registo do PWA (Service Worker)
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(err => console.log('Falha no PWA:', err));
}

// --- FUNÇÕES UTILITÁRIAS ---
const mostrarToast = (msg) => {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `bg-brandAccent px-6 py-4 rounded-xl shadow-2xl text-white font-bold transition-all duration-300 transform translate-y-0 opacity-100`;
    toast.innerHTML = `<i class="fas fa-check"></i> ${msg}`;
    container.appendChild(toast);
    setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 300); }, 3000);
};

const formatarTempo = (secs) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
};

// --- RENDERIZAÇÃO E GRÁFICOS ---
const atualizarUI = () => {
    // 1. Atualizar Selects e Listas
    const select = document.getElementById('selectMateriaCronometro');
    const lista = document.getElementById('listaMaterias');
    
    select.innerHTML = '<option value="">-- Selecionar Disciplina --</option>';
    lista.innerHTML = materias.length ? '' : '<p class="text-gray-500">Nenhuma matéria registada.</p>';

    materias.forEach(m => {
        select.innerHTML += `<option value="${m.id}">${m.nome}</option>`;
        lista.innerHTML += `
            <div class="bg-cardBg border border-gray-700 p-4 rounded-xl flex justify-between items-center">
                <div><h4 class="font-bold text-white">${m.nome}</h4><p class="text-sm text-brandPrimary">${m.assunto}</p></div>
                <button data-id="${m.id}" class="btn-apagar text-gray-500 hover:text-brandDanger"><i class="fas fa-trash"></i></button>
            </div>
        `;
    });

    // Adiciona evento de apagar matéria aos botões gerados
    document.querySelectorAll('.btn-apagar').forEach(btn => {
        btn.addEventListener('click', (e) => {
            materias = materias.filter(m => m.id !== e.currentTarget.dataset.id);
            Storage.save(materias, sessoes);
            atualizarUI();
            mostrarToast('Matéria apagada!');
        });
    });

    // 2. Atualizar Dashboard
    const totalSegundos = sessoes.reduce((acc, s) => acc + s.segundos, 0);
    document.getElementById('statTempoTotal').innerText = `${Math.floor(totalSegundos/3600)}h ${Math.floor((totalSegundos%3600)/60)}m`;
    
    // 3. Atualizar Gráfico (Chart.js)
    atualizarGrafico();
};

const atualizarGrafico = () => {
    const ctx = document.getElementById('graficoDesempenho').getContext('2d');
    
    // Processamento de dados: agrupar tempo por matéria
    const tempoPorMateria = {};
    sessoes.forEach(s => {
        tempoPorMateria[s.materiaNome] = (tempoPorMateria[s.materiaNome] || 0) + s.segundos;
    });

    const labels = Object.keys(tempoPorMateria);
    const data = Object.values(tempoPorMateria).map(v => Math.round(v / 60)); // Em minutos

    if(meuGrafico) meuGrafico.destroy(); // Apaga o gráfico antigo antes de desenhar o novo

    meuGrafico = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels.length ? labels : ['Sem dados'],
            datasets: [{
                data: data.length ? data : [1],
                backgroundColor: ['#3b82f6', '#10b981', '#8b5cf6', '#f59e0b', '#ef4444', '#1e293b'],
                borderWidth: 0
            }]
        },
        options: {
            plugins: { legend: { display: false } },
            cutout: '75%'
        }
    });
};

// --- LÓGICA DE EVENTOS DA INTERFACE ---

// Navegação (Tabs)
['dashboard', 'cronometro', 'materias'].forEach(aba => {
    document.getElementById(`nav-${aba}`).addEventListener('click', () => {
        ['dashboard', 'cronometro', 'materias'].forEach(a => {
            document.getElementById(`aba-${a}`).classList.add('hidden');
            document.getElementById(`nav-${a}`).classList.replace('bg-brandPrimary', 'bg-transparent');
            document.getElementById(`nav-${a}`).classList.replace('text-white', 'text-gray-400');
        });
        document.getElementById(`aba-${aba}`).classList.remove('hidden');
        document.getElementById(`nav-${aba}`).classList.replace('text-gray-400', 'text-white');
        document.getElementById(`nav-${aba}`).classList.add('bg-brandPrimary');
    });
});

// Formulário de Matérias
document.getElementById('formMateria').addEventListener('submit', (e) => {
    e.preventDefault();
    const nome = document.getElementById('inputNomeMateria').value;
    const assunto = document.getElementById('inputAssuntoMateria').value;
    materias.push({ id: Date.now().toString(), nome, assunto });
    Storage.save(materias, sessoes);
    document.getElementById('formMateria').reset();
    atualizarUI();
    mostrarToast('Matéria adicionada à base de dados!');
});

// Sistema de Backup e Importação
document.getElementById('btnExportar').addEventListener('click', () => {
    Storage.exportarBackup();
    mostrarToast('Ficheiro de backup gerado!');
});

document.getElementById('btnImportar').addEventListener('change', (e) => {
    if(e.target.files.length === 0) return;
    Storage.importarBackup(e.target.files[0], (sucesso) => {
        if(sucesso) {
            materias = Storage.getMaterias();
            sessoes = Storage.getSessoes();
            atualizarUI();
            mostrarToast('Base de dados restaurada com sucesso!');
        } else {
            alert('Ficheiro inválido ou corrompido, ó pá!');
        }
    });
});

// --- MOTOR DE NEUROCIÊNCIA (POMODORO & FOCO) ---
const playAlarme = () => new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3').play().catch(()=>{});

document.getElementById('btnPomodoro').addEventListener('click', () => {
    if(cronometroAtivo) return;
    isPomodoro = true;
    tempoSegundos = 25 * 60; // 25 Minutos
    document.getElementById('modoTexto').innerText = "Modo Pomodoro (Trabalho)";
    document.getElementById('displayTempo').innerText = formatarTempo(tempoSegundos);
    mostrarToast('Modo Pomodoro configurado para 25 minutos.');
});

document.getElementById('btnToggleCronometro').addEventListener('click', () => {
    const select = document.getElementById('selectMateriaCronometro');
    if(!select.value) return alert('Mainha diz: Seleciona uma matéria antes, cabra!');

    const btn = document.getElementById('btnToggleCronometro');
    if(!cronometroAtivo) {
        // INICIAR
        cronometroAtivo = true;
        select.disabled = true;
        btn.innerHTML = '<i class="fas fa-pause"></i> Pausar Foco';
        btn.classList.replace('bg-brandAccent', 'bg-amber-500');

        intervaloID = setInterval(() => {
            if(isPomodoro) {
                tempoSegundos--;
                if(tempoSegundos <= 0) {
                    playAlarme();
                    clearInterval(intervaloID);
                    cronometroAtivo = false;
                    alert('Fim do Pomodoro! Mainha manda tu descansar 5 minutos.');
                    btn.innerHTML = '<i class="fas fa-play"></i> Iniciar Foco';
                    btn.classList.replace('bg-amber-500', 'bg-brandAccent');
                }
            } else {
                tempoSegundos++;
            }
            document.getElementById('displayTempo').innerText = formatarTempo(tempoSegundos);
        }, 1000);
    } else {
        // PAUSAR
        cronometroAtivo = false;
        clearInterval(intervaloID);
        btn.innerHTML = '<i class="fas fa-play"></i> Retomar Foco';
        btn.classList.replace('bg-amber-500', 'bg-brandAccent');
    }
});

document.getElementById('btnConcluir').addEventListener('click', () => {
    if(!document.getElementById('selectMateriaCronometro').value || (tempoSegundos === 0 && !isPomodoro)) return;
    
    clearInterval(intervaloID);
    const materiaObj = materias.find(m => m.id === document.getElementById('selectMateriaCronometro').value);
    
    // Regista a sessão no histórico
    const tempoFinal = isPomodoro ? (25 * 60) - tempoSegundos : tempoSegundos;
    if(tempoFinal > 5) {
        sessoes.push({
            id: Date.now().toString(),
            materiaNome: materiaObj.nome,
            segundos: tempoFinal,
            data: new Date().toLocaleDateString('pt-PT')
        });
        Storage.save(materias, sessoes);
        atualizarUI();
        mostrarToast('Sessão guardada com sucesso!');
    }

    // Reset UI
    cronometroAtivo = false;
    isPomodoro = false;
    tempoSegundos = 0;
    document.getElementById('modoTexto').innerText = "Cronómetro Livre";
    document.getElementById('displayTempo').innerText = "00:00";
    document.getElementById('selectMateriaCronometro').disabled = false;
    const btn = document.getElementById('btnToggleCronometro');
    btn.innerHTML = '<i class="fas fa-play"></i> Iniciar Foco';
    btn.classList.replace('bg-amber-500', 'bg-brandAccent');
});

// Executa a carga inicial na interface
atualizarUI();