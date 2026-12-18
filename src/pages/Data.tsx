import { useState } from 'react';
import { Download, Upload, Trash2, ShieldCheck } from 'lucide-react';
import { PageHeader, useToast } from '../components/ui';
import { deleteAllData, downloadBackup, importData } from '../db/backup';

export default function Data() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const onImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    if (!confirm('Importar substituirá TODOS os dados atuais deste aparelho. Continuar?')) return;
    setBusy(true);
    try { await importData(await f.text()); toast('Backup importado'); } catch (err) { toast('Falha ao importar', (err as Error).message); } finally { setBusy(false); }
  };
  const onDelete = async () => {
    if (!confirm('Excluir permanentemente todos os seus dados deste aparelho? Esta ação não pode ser desfeita.')) return;
    if (prompt('Digite EXCLUIR para confirmar') !== 'EXCLUIR') return;
    await deleteAllData();
    location.hash = '#/';
  };
  return (
    <div className="space-y-3">
      <PageHeader back title="Meus dados" />
      <div className="card flex gap-3 text-sm"><ShieldCheck className="accent shrink-0" /><p>Tudo fica armazenado localmente neste navegador/aparelho. Não há conta, servidor nem rastreamento. Faça backups periódicos — se você limpar os dados do navegador ou desinstalar o app, os registros são apagados.</p></div>
      <button className="btn btn-primary w-full" disabled={busy} onClick={async () => { setBusy(true); try { await downloadBackup(); toast('Backup exportado'); } finally { setBusy(false); } }}><Download size={18} /> Exportar backup (JSON)</button>
      <label className={`btn btn-ghost w-full cursor-pointer ${busy ? 'opacity-50' : ''}`}><Upload size={18} /> Importar backup<input type="file" accept="application/json,.json" className="hidden" onChange={onImport} disabled={busy} /></label>
      <p className="muted text-xs">O backup inclui perfil, planos, registros, medidas e fotos. Guarde o arquivo em local seguro: ele contém dados pessoais de saúde.</p>
      <button className="btn btn-danger mt-6 w-full" onClick={onDelete}><Trash2 size={18} /> Excluir todos os dados</button>
    </div>
  );
}
