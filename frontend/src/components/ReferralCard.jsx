import { useContext, useEffect, useState } from "react";
import http from "../api/http";
import { toast } from "react-hot-toast";
import { ShopContext } from "../context/ShopContext";

const ReferralCard = () => {
  const { backendUrl, token } = useContext(ShopContext);
  const [code, setCode] = useState("");
  const [bonus, setBonus] = useState({ referrer: 0, friend: 0 });

  useEffect(() => {
    if (!token) return;
    http
      .get("/api/user/profile", { headers: { token } })
      .then((response) => {
        if (response.data.success) setCode(response.data.user.referralCode || "");
      })
      .catch(() => {});
    http
      .get("/api/referral/settings")
      .then((response) => {
        if (response.data.success) {
          setBonus({
            referrer: Number(response.data.settings.signupReferrerAmount) || 0,
            friend: Number(response.data.settings.signupFriendAmount) || 0,
          });
        }
      })
      .catch(() => {});
  }, [backendUrl, token]);

  if (!code) return null;

  const share =
    bonus.referrer > 0 || bonus.friend > 0
      ? `Join Charu Garments with my code ${code}. You get ₹${bonus.friend} and I get ₹${bonus.referrer} in the wallet. ${window.location.origin}/?ref=${code}`
      : `Use my Charu Garments code ${code}. ${window.location.origin}/?ref=${code}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(share);
      toast.success("Referral message copied");
    } catch {
      toast.error("Could not copy");
    }
  };

  return (
    <div className="rounded-[28px] border border-[#E6DFD6] bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-6">
      <p className="text-[10.5px] tracking-[0.16em] uppercase text-[#8A8178]">Refer and earn</p>
      <p className="mt-1 text-sm text-[#6F675F]">
        {bonus.referrer > 0 || bonus.friend > 0
          ? `When a friend signs up with your code, ₹${bonus.referrer} is added to your wallet and ₹${bonus.friend} to theirs.`
          : "Share your code. A friend who signs up with it is linked to your account."}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="rounded-xl bg-[#1C1917] px-3.5 py-2 text-sm tracking-[0.14em] text-white transition hover:bg-black">
          {code}
        </span>
        <button
          type="button"
          onClick={copy}
          className="rounded-xl border border-[#E6DFD6] px-3.5 py-2 text-xs font-semibold uppercase tracking-wider text-[#1C1917] transition hover:-translate-y-0.5 hover:border-[#1C1917] hover:bg-[#1C1917] hover:text-white"
        >
          Copy share text
        </button>
      </div>
    </div>
  );
};

export default ReferralCard;
