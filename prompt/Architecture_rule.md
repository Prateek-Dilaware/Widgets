ARCHITECTURAL RULES

Follow these strict design principles when generating the project:

1. **Single Responsibility per File**
   Each file should have one clear responsibility.
   Avoid large multi-purpose files.

2. **Avoid Large main.js**
   The Electron main process should delegate responsibilities to modules such as:

   * windowManager
   * ipcRouter
   * widgetEngine

3. **Widget Isolation**
   Each widget must be self-contained and live inside its own directory.
   Widgets should not depend on each other.

4. **Clear Layer Separation**
   Maintain strict boundaries between:

   * Core Engine (Electron backend)
   * Widget Runtime
   * React UI
   * Widget Plugins
   * DOM Context Layer

5. **No Direct DOM Access From Main**
   DOM interactions must occur only through scripts executed via:
   webContents.executeJavaScript()

6. **React UI Should Not Contain Business Logic**
   The React layer should only handle:

   * UI rendering
   * user interaction
   * displaying results

   All business logic must exist in widget task modules.

7. **Plugin-Oriented Widget System**
   The widget system must be designed so that new widgets can be added simply by placing a new folder inside the `widgets/` directory.

8. **Scalable IPC Design**
   Avoid many independent IPC handlers.
   Use a centralized IPC router that delegates tasks to the widget engine.
