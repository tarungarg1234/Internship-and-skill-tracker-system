// frontend/src/pages/Applications.jsx
import React, { useEffect, useState } from 'react';
import { fetchCompanyApplications, fetchAllApplications, decideApplication, downloadResume } from '../api';

export default function Applications(){
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showAll, setShowAll] = useState(false);

  useEffect(()=> { load(); }, [showAll]);

  async function load(){
    setLoading(true);
    const data = showAll ? await fetchAllApplications() : await fetchCompanyApplications();
    setApps(Array.isArray(data) ? data : []);
    setLoading(false);
  }

  async function handleDecision(id, action){
    if(!window.confirm(`Are you sure you want to ${action} this application?`)) return;

    // Optimistic UI: remove item locally
    setApps(prev => prev.filter(a => a._id !== id));

    const res = await decideApplication(id, action);
    if (res && res.error) {
      alert(res.error || 'Failed');
      // rollback by reloading
      load();
      return;
    }
    // success — the item was removed optimistically
    alert('Decision saved');
  }

  if(loading) return <div className="text-white p-6">Loading...</div>;
  if(!apps.length) return <div className="text-white p-6">No applications found.</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-white text-2xl">Applications</h2>
        <div className="flex items-center gap-2">
          <button onClick={()=>{ setShowAll(s=>!s); }} className="px-3 py-1 bg-white/6 rounded">
            {showAll ? 'Show Pending' : 'Show All'}
          </button>
          <button onClick={load} className="px-3 py-1 bg-white/6 rounded">Refresh</button>
        </div>
      </div>

      <div className="space-y-4">
        {apps.map(a => (
          <div key={a._id} className="p-4 bg-white/5 rounded">
            <div className="flex justify-between items-start">
              <div>
                <div className="text-white font-bold">{a.job?.title || '—'}</div>
                <div className="text-slate-300">Student: {a.student?.name || a.student}</div>
                <div className="text-slate-300 text-sm">Email: {a.student?.email || ''}</div>
                <div className="mt-2 text-slate-200">Cover letter: {a.coverLetter || '—'}</div>
                <div className="mt-1 text-slate-400 text-sm">Status: {a.status}</div>
              </div>

              <div className="flex flex-col gap-2">
                <button onClick={()=>handleDecision(a._id, 'accept')} className="px-3 py-1 bg-green-600 text-white rounded">Accept</button>
                <button onClick={()=>handleDecision(a._id, 'reject')} className="px-3 py-1 bg-red-600 text-white rounded">Reject</button>
                <button onClick={async ()=>{
                    try {
                      const { blob, filename } = await downloadResume(a._id);
                      const url = window.URL.createObjectURL(blob);
                      const link = document.createElement('a');
                      link.href = url;
                      link.download = filename || 'resume.pdf';
                      document.body.appendChild(link);
                      link.click();
                      link.remove();
                      window.URL.revokeObjectURL(url);
                    } catch (err) {
                      alert(err.message || 'Failed to download');
                    }
                  }}
                  className="px-3 py-1 bg-blue-600 text-white rounded">Download Resume</button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
