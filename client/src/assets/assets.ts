import { ClockFadingIcon, HeadsetIcon, SendIcon } from "lucide-react";
import upload_area from "./upload_area.svg";

export const assets = {
  upload_area,
};

export const ourSpecsData = [
  {
    title: "Flexible payments",
    description: "Choose an available payment option at checkout, including M-Pesa or cash on delivery.",
    icon: SendIcon,
    accent: "#05DF72",
  },
  {
    title: "Order tracking",
    description: "View your order status and purchase history from your account.",
    icon: ClockFadingIcon,
    accent: "#FF8904",
  },
  {
    title: "Independent stores",
    description: "Explore products listed by independent sellers across the marketplace.",
    icon: HeadsetIcon,
    accent: "#A684FF",
  },
];
