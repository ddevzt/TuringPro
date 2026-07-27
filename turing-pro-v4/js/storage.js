// js/storage.js
export const Storage = {
    getMaterias: () => JSON.parse(localStorage.getItem('turing_materias_v4')) || [],
    getSessoes: () => JSON.parse(localStorage.getItem('turing_sessoes_v4')) || [],
    
    save(materias, sessoes) {
        localStorage.setItem('turing_materias_v4', JSON.stringify(materias));
        localStorage.setItem('turing_sessoes_v4', JSON.stringify(sessoes));
    },

    exportarBackup() {
        const data = { materias: this.getMaterias(), sessoes: this.getSessoes() };
        const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `turing_backup_${new Date().toISOString().slice(0,10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
    },

    importarBackup(file, callback) {
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = JSON.parse(e.target.result);
                if(data.materias && data.sessoes) {
                    this.save(data.materias, data.sessoes);
                    callback(true);
                } else { callback(false); }
            } catch(err) { callback(false); }
        };
        reader.readAsText(file);
    }
};