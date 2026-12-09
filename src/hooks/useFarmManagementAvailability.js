import { useEffect, useState } from "react";
import { getAccountCapabilities } from "../services/apiService.js";

const capabilityKey = "riegar:farm-management";

export default function useFarmManagementAvailability(online = true, allowCached = false) {
  const [enabled, setEnabled] = useState(() => allowCached && localStorage.getItem(capabilityKey) === "true");
  useEffect(() => {
    if (!online) return;
    let current = true;
    getAccountCapabilities().then(result => {
      if (!current) return;
      const available = result?.farmManagement === true;
      if (available) localStorage.setItem(capabilityKey, "true");
      else localStorage.removeItem(capabilityKey);
      setEnabled(available);
    }).catch(() => {
      if (current && !allowCached) setEnabled(false);
    });
    return () => { current = false; };
  }, [online, allowCached]);
  return enabled;
}
