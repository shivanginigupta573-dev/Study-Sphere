import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import "./index.css";
import { ThemeProvider } from "./contexts/ThemeContext";
import { TasksProvider } from "./contexts/TasksContext";
import { SubjectsProvider } from "./contexts/SubjectsContext";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <TasksProvider>
          <SubjectsProvider>
            <App />
          </SubjectsProvider>
        </TasksProvider>
      </ThemeProvider>
    </BrowserRouter>
  </React.StrictMode>
);
