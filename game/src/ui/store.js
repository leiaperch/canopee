// Sauvegardes : fichiers privés de l'application Android, ou stockage local dans un navigateur.
const B = window.Canopee; const K = 'canopee-';
export const store = {
  put(k, v) { try { if (B?.save) return B.save(k, v); localStorage.setItem(K + k, v); return true; } catch (e) { console.warn(e); return false; } },
  get(k) { try { const v = B?.load ? B.load(k) : localStorage.getItem(K + k); return v || null; } catch { return null; } },
  del(k) { try { B?.remove ? B.remove(k) : localStorage.removeItem(K + k); } catch { /* rien */ } },
};
export const buzz = (ms = 12) => { try { if (B?.vibrate) B.vibrate(ms); } catch { /* rien */ } };
