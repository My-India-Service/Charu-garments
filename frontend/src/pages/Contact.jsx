import React, { useContext } from "react";
import { Link } from "react-router-dom";
import Title from "../components/Title";
import { assets } from "../assets/assets";
import NewsletterBox from "../components/NewsletterBox";
import { ShopContext } from "../context/ShopContext";
import { whatsappBulkLink } from "../utils/whatsapp";
import {
  Phone,
  Mail,
  MapPin,
  Sparkles,
  Truck,
  RefreshCw,
  Headset,
  Clock3,
  ShieldCheck,
} from "lucide-react";

const Contact = () => {
  const { siteSettings } = useContext(ShopContext);
  const phoneHref = `tel:${String(siteSettings.phone || "").replace(/[^\d+]/g, "")}`;
  const bulkWhatsApp = whatsappBulkLink(siteSettings);
  const features = [
    {
      icon: <Sparkles className="w-4 h-4" />,
      text: "Premium quality fashion",
    },
    {
      icon: <Truck className="w-4 h-4" />,
      text: "Fast delivery across India",
    },
    {
      icon: <ShieldCheck className="w-4 h-4" />,
      text: "Secure payments & checkout",
    },
    {
      icon: <Headset className="w-4 h-4" />,
      text: "Dedicated customer support",
    },
  ];

  return (
    <div className="px-4 sm:px-0">
      {/* Header */}
      <div className="text-2xl text-center pt-8 border-t border-[#E6DFD6] mb-10">
        <Title text1={"CONTACT"} text2={"US"} />

        <p className="mt-3 text-sm text-gray-500 max-w-xl mx-auto leading-7">
          Have a question about an order, sizing, or our latest collection?
          We're always happy to help. You can also{" "}
          <Link to="/feedback" className="text-[#7A3030] underline underline-offset-2">
            share feedback
          </Link>
          .
        </p>
      </div>

      {/* Contact Section */}
      <div className="flex flex-col md:flex-row gap-10 lg:gap-16 mb-20 items-stretch">
        {/* Image */}
        <div className="group w-full md:max-w-[450px] flex-shrink-0 overflow-hidden rounded-2xl border border-[#E6DFD6] bg-[#FBF9F6] shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-md">
          <img
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            src={assets.contact_img}
            alt="Charu Garments Contact"
          />
        </div>

        {/* Content */}
        <div className="flex flex-col justify-center flex-1">
          {/* Store */}
          <div className="py-5 border-b border-gray-100">
            <p className="text-xs tracking-[0.15em] uppercase font-semibold text-gray-400 mb-4">
              Our Store
            </p>

            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-black mt-0.5" />

              <div>
                <p className="font-semibold text-gray-900">
                  Charu Garments
                </p>

                {siteSettings.address ? (
                  <p className="text-sm text-gray-500 mt-1 whitespace-pre-line">
                    {siteSettings.address}
                  </p>
                ) : null}
              </div>
            </div>
          </div>

          {/* Contact */}
          <div className="py-5 border-b border-gray-100">
            <p className="text-xs tracking-[0.15em] uppercase font-semibold text-gray-400 mb-4">
              Get in Touch
            </p>

            <div className="flex flex-col gap-4">
              {siteSettings.phone ? (
                <a
                  href={phoneHref}
                  className="group flex items-center gap-3 rounded-xl px-2 py-1.5 text-sm text-gray-600 transition hover:bg-[#F4F0EA] hover:text-black"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1C1917] transition duration-200 group-hover:scale-105 group-hover:bg-[#7A3030]">
                    <Phone className="w-4 h-4 text-white" />
                  </div>
                  {siteSettings.phone}
                </a>
              ) : null}

              {siteSettings.email ? (
                <a
                  href={`mailto:${siteSettings.email}`}
                  className="group flex items-center gap-3 rounded-xl px-2 py-1.5 text-sm text-gray-600 transition hover:bg-[#F4F0EA] hover:text-black"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1C1917] transition duration-200 group-hover:scale-105 group-hover:bg-[#7A3030]">
                    <Mail className="w-4 h-4 text-white" />
                  </div>
                  {siteSettings.email}
                </a>
              ) : null}

              {bulkWhatsApp ? (
                <a
                  href={bulkWhatsApp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#1ebe57] hover:shadow-md"
                >
                  Bulk order on WhatsApp
                </a>
              ) : null}
            </div>
          </div>

          {/* Why Choose */}
          <div className="py-5 border-b border-gray-100">
            <p className="text-xs tracking-[0.15em] uppercase font-semibold text-gray-400 mb-4">
              Why Choose Charu Garments
            </p>

            <div className="grid sm:grid-cols-2 gap-4">
              {features.map((item, index) => (
                <div
                  key={index}
                  className="flex items-center gap-3 rounded-xl px-2 py-2 text-sm text-gray-600 transition hover:bg-[#F4F0EA] hover:text-[#1C1917]"
                >
                  <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center">
                    {item.icon}
                  </div>

                  {item.text}
                </div>
              ))}
            </div>
          </div>

          {/* Support */}
          <div className="py-5">
            <p className="text-xs tracking-[0.15em] uppercase font-semibold text-gray-400 mb-4">
              Support Hours
            </p>

            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-full bg-black flex items-center justify-center">
                <Clock3 className="w-4 h-4 text-white" />
              </div>

              <div>
                <p className="font-medium text-gray-900">Monday - Saturday</p>

                <p className="text-sm text-gray-500">9:00 AM - 8:00 PM IST</p>
              </div>
            </div>

            <p className="text-sm text-gray-500 leading-7">
              Need help with an order, product details, or sizing? Our support
              team is ready to assist you with a quick response.
            </p>
          </div>
        </div>
      </div>

      <NewsletterBox />
    </div>
  );
};

export default Contact;
