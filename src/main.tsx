import ReactDOM from "react-dom/client";
import { App } from "@/App";
import "./index.css";
import "./i18n/config";
import { installDateTimeFormattingGuard } from "@/utils/dateTime";

installDateTimeFormattingGuard();

ReactDOM.createRoot(document.getElementById("root")!).render(<App />);
