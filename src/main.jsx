import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "@fontsource-variable/inter";
import "./index.css";
import App from "./App";
class Boundary extends React.Component {
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state?.failed ? (
      <main>
        Unable to load this page. <a href="/">Return home</a>
      </main>
    ) : (
      this.props.children
    );
  }
}
createRoot(document.getElementById("root")).render(
  <Boundary>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </Boundary>,
);
