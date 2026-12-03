import { useContext, useState } from "react";
import { ShopContext } from "../context/ShopContext";

const LeadCapture = () => {
  const { askLead, setAskLead, saveLeadContact } = useContext(ShopContext);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  if (!askLead) return null;

  const save = (event) => {
    event.preventDefault();
    saveLeadContact(name, phone);
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <form
        onSubmit={save}
        className="w-full max-w-md rounded-2xl bg-[#F4F0EA] p-5 shadow-xl"
      >
        <p className="text-xs uppercase tracking-[0.16em] text-[#8A8178]">
          WhatsApp reminder
        </p>
        <h2 className="mt-2 text-lg font-semibold text-[#1C1917]">
          Cart save ho gaya
        </h2>
        <p className="mt-1 text-sm text-[#6B645C]">
          Naam aur WhatsApp number dijiye. Order complete na ho to hum isi number
          par offer ya reminder bhej sakte hain.
        </p>
        <label className="mt-4 block text-sm text-[#1C1917]">
          Name
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="mt-1 w-full rounded-xl border border-[#E6DFD6] bg-white px-3 py-2.5"
            placeholder="Your name"
          />
        </label>
        <label className="mt-3 block text-sm text-[#1C1917]">
          WhatsApp number
          <input
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            inputMode="numeric"
            className="mt-1 w-full rounded-xl border border-[#E6DFD6] bg-white px-3 py-2.5"
            placeholder="10-digit mobile number"
            required
          />
        </label>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => setAskLead(false)}
            className="flex-1 rounded-xl border border-[#E6DFD6] px-4 py-2.5 text-sm"
          >
            Not now
          </button>
          <button
            type="submit"
            className="flex-1 rounded-xl bg-[#1C1917] px-4 py-2.5 text-sm text-white"
          >
            Save number
          </button>
        </div>
      </form>
    </div>
  );
};

export default LeadCapture;
