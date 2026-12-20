/* ============================================================
   ProgInSchool code — Minimalist Hardcore IDE Controller (v4)
   - Per-language isolated workspaces (Python / C++ / C)
   - Consistent simple starter template (2 numbers -> sum)
   - Seamless inline terminal stdin (no separate input box/badge)
   - Editor zoom + Terminal zoom + CPU time & peak memory metrics
   - Expanded structured terminal help popover (UA / EN)
   ============================================================ */

(() => {
  'use strict';

  const STORAGE_PREFIX = 'proginschool_ide_v4_';

  const FLAGS = {
    uk: `<svg width="18" height="13" viewBox="0 0 18 13" xmlns="http://www.w3.org/2000/svg">
      <rect width="18" height="6.5" fill="#0057B7"/>
      <rect y="6.5" width="18" height="6.5" fill="#FFD700"/>
    </svg>`,
    en: `<svg width="18" height="13" viewBox="0 0 60 36" xmlns="http://www.w3.org/2000/svg">
      <rect width="60" height="36" fill="#012169"/>
      <path d="M0,0 L60,36 M60,0 L0,36" stroke="#fff" stroke-width="6"/>
      <path d="M0,0 L60,36 M60,0 L0,36" stroke="#C8102E" stroke-width="3"/>
      <path d="M30,0 V36 M0,18 H60" stroke="#fff" stroke-width="10"/>
      <path d="M30,0 V36 M0,18 H60" stroke="#C8102E" stroke-width="6"/>
    </svg>`,
  };

  const LANG_META = {
    python: {
      name: 'Python',
      file: 'main.py',
      cmMode: 'python',
      iconSvg: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <path d="M11.9 2C7.4 2 7.8 4 7.8 4v2.1h4.3v.7H6.1S3 6.4 3 11s2.7 4.4 2.7 4.4h1.6v-2.1s-.1-2.7 2.6-2.7h4.5s2.5 0 2.5-2.4V4.4S17.3 2 11.9 2Zm-2.1 1.4a.85.85 0 1 1 0 1.7.85.85 0 0 1 0-1.7Z" fill="#3776AB"/>
        <path d="M12.1 22c4.5 0 4.1-2 4.1-2v-2.1h-4.3v-.7h6s3.1.4 3.1-4.2-2.7-4.4-2.7-4.4h-1.6v2.1s.1 2.7-2.6 2.7H9.6s-2.5 0-2.5 2.4v3.8S6.7 22 12.1 22Zm2.1-1.4a.85.85 0 1 1 0-1.7.85.85 0 0 1 0-1.7Z" fill="#FFD43B"/>
      </svg>`,
    },
    cpp: {
      name: 'C++',
      file: 'main.cpp',
      cmMode: 'text/x-c++src',
      iconSvg: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <path d="M12 2 3.5 6.9v10.2L12 22l8.5-4.9V6.9L12 2Z" fill="#00599C"/>
        <path d="M12 7a5 5 0 1 0 4.3 7.5l-2.1-1.2a2.6 2.6 0 1 1 0-2.6l2.1-1.2A5 5 0 0 0 12 7Z" fill="#fff"/>
        <path d="M16.5 11.3h1v-1h.8v1h1v.8h-1v1h-.8v-1h-1v-.8Zm3.1 0h.9v-1h.8v1h.9v.8h-.9v1h-.8v-1h-.9v-.8Z" fill="#fff"/>
      </svg>`,
    },
    c: {
      name: 'C',
      file: 'main.c',
      cmMode: 'text/x-csrc',
      iconSvg: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <path d="M12 2 3.5 6.9v10.2L12 22l8.5-4.9V6.9L12 2Z" fill="#5C6BC0"/>
        <path d="M12 7a5 5 0 1 0 4.3 7.5l-2.1-1.2a2.6 2.6 0 1 1 0-2.6l2.1-1.2A5 5 0 0 0 12 7Z" fill="#fff"/>
      </svg>`,
    },
  };

  // Consistent simple template across all 3 languages: read 2 numbers, print sum
  const TEMPLATES = {
    python: `a = int(input("a = "))
b = int(input("b = "))
print(a + b)
`,
    cpp: `#include <iostream>
using namespace std;

int main() {
    int a, b;
    cout << "a = ";
    cin >> a;
    cout << "b = ";
    cin >> b;
    cout << a + b << endl;
    return 0;
}
`,
    c: `#include <stdio.h>

int main() {
    int a, b;
    printf("a = ");
    scanf("%d", &a);
    printf("b = ");
    scanf("%d", &b);
    printf("%d\\n", a + b);
    return 0;
}
`,
  };

  const DEFAULT_INPUT_TXT = `15\n27`;

  // ---------------- I18N (UA / EN) ----------------
  const I18N = {
    uk: {
      localeCode: 'ua',
      localeOptUk: 'Українська',
      localeOptEn: 'Англійська',
      run: 'Запустити',
      stop: 'Зупинити',
      runTitle: 'Запустити код (Ctrl+Enter)',
      stopTitle: 'Зупинити виконання',
      stdinPaneTitle: 'Вхідні дані',
      stdinHelpTitle: 'Як працюють вхідні дані',
      stdinHelpHtml:
        '<p class="help-prose">Дані з цього блоку <strong>автоматично</strong> передаються у стандартні функції введення (<code>input()</code>, <code>cin</code>, <code>scanf()</code>) — відкривати файл у коді не потрібно.</p>' +
        '<p class="help-prose">Вміст зберігається у файлі <code>input.txt</code>, тому за потреби до нього також можна звертатися в терміналі (наприклад, <code>&lt; input.txt</code>).</p>',
      consoleTitle: 'Термінал',
      tabRepl: 'Консоль',
      tabReplTitle: 'Інтерактивна консоль Python (>>>)',
      restartRepl: 'Скинути',
      restartReplTitle: 'Перезапустити консоль Python (очистити змінні)',
      modeInteractive: 'Інтерактивний',
      modeInteractiveTitle: 'Вводити дані прямо в терміналі під час виконання',
      modeStdin: 'Вхідні дані',
      modeStdinTitle: 'Відкрити блок вхідних даних (input.txt) для тестування',
      sample: 'Приклад',
      sampleTitle: 'Повернути базовий приклад (сума двох чисел)',
      clearCode: 'Очистити',
      clearCodeTitle: 'Очистити редактор',
      copy: 'Копіювати',
      copied: 'Скопійовано',
      copyTitle: 'Копіювати код у буфер обміну',
      downloadFileTitle: 'Завантажити поточний файл',
      downloadProjectTitle: 'Завантажити проєкт архівом (.zip)',
      menuDownloadProject: 'Завантажити проєкт (.zip)',
      projectModalTitle: 'Завантажити проєкт',
      projectNameLabel: 'Назва проєкту (теки в архіві)',
      projectFilesHeading: 'Файли, що увійдуть в архів:',
      cancel: 'Скасувати',
      confirmDownloadZip: 'Завантажити .zip',
      clear: 'Очистити',
      close: 'Згорнути',
      newFile: 'Новий файл',
      uploadFile: 'Завантажити',
      newFilePrompt: 'Шлях до нового файлу (напр. data/test.txt або helper.py):',
      ready: 'Готово',
      running: 'Виконання...',
      compiling: 'Компіляція...',
      waitingInput: 'Очікує ввід',
      stopped: 'Зупинено',
      error: 'Помилка',
      exitOk: 'Код 0',
      exitCode: (c) => `Код ${c}`,
      loadingPython: 'Завантаження Python...',
      loadingCpp: 'Завантаження C/C++...',
      loadingPackages: (pkgs) => `Завантаження пакетів: ${pkgs}...`,
      metricTime: 'Час',
      metricMem: "Пам'ять",
      unitSec: 'с',
      unitMs: 'мс',
      unitB: 'Б',
      unitKB: 'КБ',
      unitMB: 'МБ',
      themeTitle: 'Змінити тему (світла / темна)',
      fullscreenEnterTitle: 'На весь екран',
      fullscreenExitTitle: 'Вийти з повноекранного режиму',
      presentationEnterTitle: 'Режим презентації (140%)',
      presentationExitTitle: 'Вийти з режиму презентації',
      appHelpTitle: 'Довідка по середовищу',
      appHelpOverview: [
        ['Мови та файли', 'Оберіть Python, C++ або C у верхньому списку — кожна мова має власний ізольований проєкт. Натисніть на назву файлу в редакторі, щоб створювати, завантажувати файли або експортувати проєкт у .zip.'],
        ['Запуск і ввід', 'Натисніть «Запустити» (Ctrl+Enter) або вводьте команди вручну в терміналі (python main.py, g++ main.cpp && ./main.out, gcc main.c && ./main.out). Режим «Вхідні дані» автоматично передає вміст input.txt у програму.'],
        ['Вигляд і планшет', 'Перемикайте 4 розкладки панелей, світлу/темну тему, масштаб редактора й термінала внизу та кнопку повного екрана. На планшеті сайт можна додати на головний екран (PWA) для запуску без панелі браузера.'],
      ],
      appHelpShortcutsTitle: 'Основні гарячі клавіші',
      appHelpShortcuts: [
        ['Ctrl+Enter', 'Запустити / зупинити код'],
        ['Ctrl+A', 'Виділити весь код'],
        ['Ctrl+C / Ctrl+V', 'Копіювати / вставити'],
        ['Ctrl+X', 'Вирізати виділене'],
        ['Ctrl+Z / Ctrl+Y', 'Скасувати / повторити дію'],
        ['Ctrl+/', 'Закоментувати рядок'],
        ['Tab / Shift+Tab', 'Відступ / автодоповнення'],
        ['Ctrl+C (термінал)', 'Перервати виконання'],
        ['Ctrl+D (термінал)', 'Кінець вводу (EOF)'],
        ['Ctrl+L (термінал)', 'Очистити термінал'],
      ],
      helpTitle: 'Довідка терміналу',
      helpSections: [
        {
          title: 'Запуск і компіляція',
          items: [
            ['python main.py [аргументи]', 'Запускає Python-скрипт. Передані аргументи (напр. --name Alex -n 5) доступні через sys.argv та argparse. Підтримуються бібліотеки requests (HTTP API), numpy, pandas, matplotlib.'],
            ['g++ main.cpp', 'Компілює C++ код і створює виконуваний файл main.out за замовчуванням.'],
            ['g++ main.cpp -o app', 'Компілює C++ код у виконуваний файл із заданим ім’ям app (прапор -o задає назву вихідного файлу).'],
            ['gcc main.c -o app', 'Компілює C-програму у виконуваний файл app (без -o створюється main.out).'],
            ['./main.out  або  ./app', 'Запускає раніше скомпільований виконуваний файл із поточної директорії.'],
          ],
        },
        {
          title: 'Перенаправлення та ланцюжки команд',
          items: [
            ['< input.txt', 'Подає вміст зазначеного файлу на стандартний ввід програми (напр. python main.py < input.txt або ./app < data/test.txt).'],
            ['echo "10 20" > file.txt', 'Записує текст у файл (створює новий або перезаписує існуючий).'],
            ['echo "30" >> file.txt', 'Дописує рядок у кінець файлу без видалення попереднього вмісту.'],
            ['команда1 && команда2', 'Виконує другу команду лише якщо перша завершилась без помилок (напр. g++ main.cpp -o app && ./app).'],
          ],
        },
        {
          title: 'Робота з файлами та директоріями',
          items: [
            ['ls  /  ls -la [папка]', 'Показує список файлів і папок поточного проєкту (ls -la виводить права, власника та розмір у байтах).'],
            ['pwd', 'Виводить повний шлях до поточної робочої директорії (/root/code).'],
            ['cd <папка>  /  cd ..', 'Переходить у вказану директорію або на рівень вище (cd без аргументів повертає в ~/code).'],
            ['mkdir <папка>', 'Створює нову директорію (підтримує вкладені шляхи, напр. mkdir data/tests).'],
            ['touch <файл>', 'Створює новий порожній файл у локальному сховищі проєкту.'],
            ['cat <файл>', 'Виводить текстовий вміст файлу прямо в термінал.'],
            ['cp <звідки> <куди>  /  mv <звідки> <куди>', 'Копіює або переміщує (перейменовує) файл у межах проєкту.'],
            ['rm <файл>  /  rm -r <папка>', 'Видаляє файл або скомпільований бінарник (-r видаляє директорію разом із вмістом).'],
            ['edit <файл>', 'Відкриває зазначений файл (або створює новий) безпосередньо в редакторі коду.'],
          ],
        },
        {
          title: 'Керування та гарячі клавіші',
          items: [
            ['Ctrl+Enter', 'Швидкий запуск поточного файлу (еквівалент кнопки «Запустити»).'],
            ['Ctrl+C', 'Негайно зупиняє виконання програми (зокрема нескінченні цикли).'],
            ['Ctrl+D', 'Надсилає сигнал кінця вводу (EOF) під час інтерактивного вводу даних.'],
            ['clear  або  Ctrl+L', 'Очищає екран термінала.'],
            ['Tab  /  ↑ ↓', 'Автодоповнення команд і назв файлів / навігація історією введених команд.'],
          ],
        },
      ],
      layoutTitles: {
        'side-right': 'Код ліворуч · Термінал праворуч',
        'stack-bottom': 'Код згори · Термінал знизу',
        'side-left': 'Термінал ліворуч · Код праворуч',
        'stack-top': 'Термінал згори · Код знизу',
      },
      splitterTitle: 'Перетягніть для зміни розміру (подвійний клік — скинути)',
      zoomResetTitle: 'Скинути масштаб (100%)',
      lines: (n) => {
        const m10 = n % 10;
        const m100 = n % 100;
        if (m10 === 1 && m100 !== 11) return `${n} рядок`;
        if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return `${n} рядки`;
        return `${n} рядків`;
      },
      stoppedMsg: '^C',
      compiledOk: (bin, ms) => `[ok] Compiled -> ./${bin} (${ms} ms)`,
      needHttpCpp: 'Інтерактивний ввід C/C++ недоступний у цьому режимі. Оновіть сторінку або перемкніться на «Вхідні дані».',
      downloadPng: 'Завантажити PNG',
      openInGraphics: 'У графіку',
      openInGraphicsTitle: 'Відкрити у блоці «Графіка» для детального перегляду',
      plotPaneTitle: 'Графіка',
      openImageLabel: 'Відкрити',
      openImageTitle: 'Відкрити зображення у проєкті',
      downloadPlotTitle: 'Завантажити зображення',
      closePlotTitle: 'Закрити графіку',
      resetProjectTitle: 'Забути проєкт (очистити кеш)',
      resetProjectConfirm: 'Очистити кеш і скинути всі файли проєктів до початкового стану?',
      paneCollapseTitle: 'Згорнути блок',
      paneExpandTitle: 'Розгорнути блок',
      paneMaxTitle: 'Розгорнути блок на весь екран',
      paneRestoreTitle: 'Відновити звичайний розмір',
      fileTypeText: 'Текст',
    },
    en: {
      localeCode: 'eng',
      localeOptUk: 'Ukrainian',
      localeOptEn: 'English',
      run: 'Run',
      stop: 'Stop',
      runTitle: 'Run code (Ctrl+Enter)',
      stopTitle: 'Stop execution',
      stdinPaneTitle: 'Input data',
      stdinHelpTitle: 'How input data works',
      stdinHelpHtml:
        '<p class="help-prose">Data entered here is <strong>automatically</strong> fed into standard input functions (<code>input()</code>, <code>cin</code>, <code>scanf()</code>) — you do not need to open a file in your code.</p>' +
        '<p class="help-prose">The content is saved in <code>input.txt</code>, so you can also reference it directly in the terminal (e.g. <code>&lt; input.txt</code>).</p>',
      consoleTitle: 'Terminal',
      tabRepl: 'Console',
      tabReplTitle: 'Interactive Python console (>>>)',
      restartRepl: 'Reset',
      restartReplTitle: 'Restart Python console (clear variables)',
      modeInteractive: 'Interactive',
      modeInteractiveTitle: 'Type input directly inside the terminal during execution',
      modeStdin: 'Input data',
      modeStdinTitle: 'Open input data panel (input.txt) for test runs',
      sample: 'Sample',
      sampleTitle: 'Restore basic sample (sum of two numbers)',
      clearCode: 'Clear',
      clearCodeTitle: 'Clear editor content',
      copy: 'Copy',
      copied: 'Copied',
      copyTitle: 'Copy code to clipboard',
      downloadFileTitle: 'Download current file',
      downloadProjectTitle: 'Download project as archive (.zip)',
      menuDownloadProject: 'Download project (.zip)',
      projectModalTitle: 'Download project',
      projectNameLabel: 'Project name (archive folder)',
      projectFilesHeading: 'Files included in archive:',
      cancel: 'Cancel',
      confirmDownloadZip: 'Download .zip',
      clear: 'Clear',
      close: 'Collapse',
      newFile: 'New file',
      uploadFile: 'Upload',
      newFilePrompt: 'New file path (e.g. data/test.txt or helper.py):',
      ready: 'Ready',
      running: 'Running...',
      compiling: 'Compiling...',
      waitingInput: 'Waiting input',
      stopped: 'Stopped',
      error: 'Error',
      exitOk: 'Exit 0',
      exitCode: (c) => `Exit ${c}`,
      loadingPython: 'Loading Python...',
      loadingCpp: 'Loading C/C++...',
      loadingPackages: (pkgs) => `Loading packages: ${pkgs}...`,
      metricTime: 'Time',
      metricMem: 'Memory',
      unitSec: 's',
      unitMs: 'ms',
      unitB: 'B',
      unitKB: 'KB',
      unitMB: 'MB',
      themeTitle: 'Toggle theme (Light / Dark)',
      fullscreenEnterTitle: 'Fullscreen',
      fullscreenExitTitle: 'Exit fullscreen',
      presentationEnterTitle: 'Presentation mode (140%)',
      presentationExitTitle: 'Exit presentation mode',
      appHelpTitle: 'IDE Quick Guide',
      appHelpOverview: [
        ['Languages & Files', 'Select Python, C++, or C from the top dropdown — each language has its own isolated workspace. Click the filename in the editor to create/upload files or export the project as a .zip archive.'],
        ['Running & Input', 'Press Run (Ctrl+Enter) or type commands directly in the terminal (python main.py, g++ main.cpp && ./main.out, gcc main.c && ./main.out). Switching to "Input data" automatically feeds input.txt to stdin.'],
        ['Layout & Tablets', 'Switch between 4 panel layouts, light/dark themes, independent editor/terminal zoom controls at the bottom, and Fullscreen mode. On tablets, use "Add to Home Screen" for native fullscreen presentation.'],
      ],
      appHelpShortcutsTitle: 'Keyboard Shortcuts',
      appHelpShortcuts: [
        ['Ctrl+Enter', 'Run / stop program'],
        ['Ctrl+A', 'Select all code'],
        ['Ctrl+C / Ctrl+V', 'Copy / paste'],
        ['Ctrl+X', 'Cut selection'],
        ['Ctrl+Z / Ctrl+Y', 'Undo / redo'],
        ['Ctrl+/', 'Toggle comment'],
        ['Tab / Shift+Tab', 'Indent / autocomplete'],
        ['Ctrl+C (terminal)', 'Terminate execution'],
        ['Ctrl+D (terminal)', 'End of input (EOF)'],
        ['Ctrl+L (terminal)', 'Clear terminal'],
      ],
      helpTitle: 'Terminal Reference',
      helpSections: [
        {
          title: 'Run & Compile',
          items: [
            ['python main.py [args]', 'Runs a Python script. CLI flags/arguments (e.g. --name Alex -n 5) are passed into sys.argv and argparse. Supports requests (HTTP API), numpy, pandas, matplotlib.'],
            ['g++ main.cpp', 'Compiles C++ code into the default executable named main.out.'],
            ['g++ main.cpp -o app', 'Compiles C++ code into an executable named app (-o specifies output binary name).'],
            ['gcc main.c -o app', 'Compiles C code into an executable named app (defaults to main.out without -o).'],
            ['./main.out  or  ./app', 'Executes a compiled binary from the current working directory.'],
          ],
        },
        {
          title: 'Redirection & Chaining',
          items: [
            ['< input.txt', 'Feeds file contents to standard input (e.g. python main.py < input.txt or ./app < data/test.txt).'],
            ['echo "10 20" > file.txt', 'Writes text to a file (creates a new file or overwrites existing content).'],
            ['echo "30" >> file.txt', 'Appends a line to the end of a file without erasing existing content.'],
            ['cmd1 && cmd2', 'Runs cmd2 only if cmd1 exited with status 0 (e.g. g++ main.cpp -o app && ./app).'],
          ],
        },
        {
          title: 'Files & Directories',
          items: [
            ['ls  /  ls -la [dir]', 'Lists files and folders in the current project (ls -la prints permissions, owner, and byte sizes).'],
            ['pwd', 'Prints the full path of the current working directory (/root/code).'],
            ['cd <dir>  /  cd ..', 'Changes into a subdirectory or moves up one level (cd with no args returns to ~/code).'],
            ['mkdir <dir>', 'Creates a new directory (supports nested paths like mkdir data/tests).'],
            ['touch <file>', 'Creates a new empty file stored in browser cache.'],
            ['cat <file>', 'Prints the contents of a text file to the terminal.'],
            ['cp <src> <dst>  /  mv <src> <dst>', 'Copies or moves/renames a file inside the current project.'],
            ['rm <file>  /  rm -r <dir>', 'Deletes a file or compiled binary (-r removes a directory recursively).'],
            ['edit <file>', 'Opens an existing file (or creates a new one) directly in the code editor.'],
          ],
        },
        {
          title: 'Controls & Shortcuts',
          items: [
            ['Ctrl+Enter', 'Quickly compiles and runs the current file (same as the Run button).'],
            ['Ctrl+C', 'Immediately terminates a running program (including infinite loops).'],
            ['Ctrl+D', 'Sends end-of-file (EOF) during interactive terminal input.'],
            ['clear  or  Ctrl+L', 'Clears the terminal screen.'],
            ['Tab  /  ↑ ↓', 'Autocompletes commands and filenames / browses command history.'],
          ],
        },
      ],
      layoutTitles: {
        'side-right': 'Editor Left · Terminal Right',
        'stack-bottom': 'Editor Top · Terminal Bottom',
        'side-left': 'Terminal Left · Editor Right',
        'stack-top': 'Terminal Top · Editor Bottom',
      },
      splitterTitle: 'Drag to resize (double-click to reset)',
      zoomResetTitle: 'Reset zoom (100%)',
      lines: (n) => (n === 1 ? '1 line' : `${n} lines`),
      stoppedMsg: '^C',
      compiledOk: (bin, ms) => `[ok] Compiled -> ./${bin} (${ms} ms)`,
      needHttpCpp: 'Interactive C/C++ input is unavailable in this environment. Reload the page or switch to "Input data" mode.',
      downloadPng: 'Download PNG',
      openInGraphics: 'Open in Graphics',
      openInGraphicsTitle: 'Open in the Graphics pane for a larger view',
      plotPaneTitle: 'Graphics',
      openImageLabel: 'Open',
      openImageTitle: 'Open image into project',
      downloadPlotTitle: 'Download image',
      closePlotTitle: 'Close graphics',
      resetProjectTitle: 'Forget project (clear cache)',
      resetProjectConfirm: 'Clear cached files and reset all projects to their defaults?',
      paneCollapseTitle: 'Collapse panel',
      paneExpandTitle: 'Expand panel',
      paneMaxTitle: 'Maximize panel',
      paneRestoreTitle: 'Restore panel size',
      fileTypeText: 'Text',
    },
  };

  // ---------------- DOM REFERENCES ----------------
  const htmlEl = document.documentElement;
  const workspaceEl = document.getElementById('workspace');
  const codeAreaEl = document.getElementById('codeArea');
  const ioAreaEl = document.getElementById('ioArea');
  const editorPaneEl = document.getElementById('editorPane');
  const consolePaneEl = document.getElementById('consolePane');
  const editorHostEl = document.getElementById('editorHost');
  const resetProjectBtn = document.getElementById('resetProjectBtn');
  const mainSplitterEl = document.getElementById('mainSplitter');
  const stdinSplitterEl = document.getElementById('stdinSplitter');
  const plotSplitterEl = document.getElementById('plotSplitter');
  const stdinPaneEl = document.getElementById('stdinPane');
  const stdinPaneTitleEl = document.getElementById('stdinPaneTitle');
  const stdinHelpBtn = document.getElementById('stdinHelpBtn');
  const stdinInputEl = document.getElementById('stdinInput');
  const stdinLinesMetaEl = document.getElementById('stdinLinesMeta');
  const clearStdinBtn = document.getElementById('clearStdinBtn');
  const closeStdinBtn = document.getElementById('closeStdinBtn');

  const plotPaneEl = document.getElementById('plotPane');
  const plotPaneTitleEl = document.getElementById('plotPaneTitle');
  const plotTitleHintEl = document.getElementById('plotTitleHint');
  const plotNavEl = document.getElementById('plotNav');
  const plotPrevBtn = document.getElementById('plotPrevBtn');
  const plotCounterEl = document.getElementById('plotCounter');
  const plotNextBtn = document.getElementById('plotNextBtn');
  const downloadPlotBtn = document.getElementById('downloadPlotBtn');
  const closePlotBtn = document.getElementById('closePlotBtn');
  const plotImageEl = document.getElementById('plotImage');

  const langDropdownEl = document.getElementById('langDropdown');
  const langTriggerEl = document.getElementById('langTrigger');
  const langTriggerIconEl = document.getElementById('langTriggerIcon');
  const langTriggerLabelEl = document.getElementById('langTriggerLabel');
  const langMenuEl = document.getElementById('langMenu');

  const localeDropdownEl = document.getElementById('localeDropdown');
  const localeTriggerEl = document.getElementById('localeTrigger');
  const localeTriggerFlagEl = document.getElementById('localeTriggerFlag');
  const localeTriggerLabelEl = document.getElementById('localeTriggerLabel');
  const localeMenuEl = document.getElementById('localeMenu');
  const localeOptUkEl = document.getElementById('localeOptUk');
  const localeOptEnEl = document.getElementById('localeOptEn');

  const fileDropdownEl = document.getElementById('fileDropdown');
  const fileTriggerEl = document.getElementById('fileTrigger');
  const fileLabelEl = document.getElementById('fileLabel');
  const fileMenuEl = document.getElementById('fileMenu');
  const fileMenuListEl = document.getElementById('fileMenuList');
  const newFileBtn = document.getElementById('newFileBtn');
  const newFileLabelEl = document.getElementById('newFileLabel');
  const uploadFileBtn = document.getElementById('uploadFileBtn');
  const uploadFileLabelEl = document.getElementById('uploadFileLabel');
  const fileUploadInputEl = document.getElementById('fileUploadInput');

  const layoutSwitchEl = document.getElementById('layoutSwitch');
  const modeSwitchEl = document.getElementById('modeSwitch');
  const modeInteractiveBtn = document.getElementById('modeInteractiveBtn');
  const modeStdinBtn = document.getElementById('modeStdinBtn');

  const runBtn = document.getElementById('runBtn');
  const runLabelEl = document.getElementById('runLabel');
  const appHelpBtn = document.getElementById('appHelpBtn');
  const themeBtn = document.getElementById('themeBtn');
  const presentationBtn = document.getElementById('presentationBtn');
  const fullscreenBtn = document.getElementById('fullscreenBtn');
  const metaThemeColorEl = document.getElementById('metaThemeColor');
  const resetCodeBtn = document.getElementById('resetCodeBtn');
  const clearCodeBtn = document.getElementById('clearCodeBtn');
  const copyCodeBtn = document.getElementById('copyCodeBtn');
  const downloadCodeBtn = document.getElementById('downloadCodeBtn');
  const downloadProjectBtn = document.getElementById('downloadProjectBtn');

  const projectModalEl = document.getElementById('projectModal');
  const projectModalTitleEl = document.getElementById('projectModalTitle');
  const closeProjectModalBtn = document.getElementById('closeProjectModalBtn');
  const projectModalFormEl = document.getElementById('projectModalForm');
  const projectNameLabelEl = document.getElementById('projectNameLabel');
  const projectNameInputEl = document.getElementById('projectNameInput');
  const projectFilesHeadingEl = document.getElementById('projectFilesHeading');
  const projectFilesListEl = document.getElementById('projectFilesList');
  const cancelProjectModalBtn = document.getElementById('cancelProjectModalBtn');
  const confirmProjectDownloadBtn = document.getElementById('confirmProjectDownloadBtn');

  const cursorPosLabelEl = document.getElementById('cursorPosLabel');
  const editorLangMetaEl = document.getElementById('editorLangMeta');
  const zoomOutBtn = document.getElementById('zoomOutBtn');
  const zoomResetBtn = document.getElementById('zoomResetBtn');
  const zoomInBtn = document.getElementById('zoomInBtn');

  const termZoomOutBtn = document.getElementById('termZoomOutBtn');
  const termZoomResetBtn = document.getElementById('termZoomResetBtn');
  const termZoomInBtn = document.getElementById('termZoomInBtn');

  const consoleTabsEl = document.getElementById('consoleTabs');
  const tabTerminalBtn = document.getElementById('tabTerminalBtn');
  const tabReplBtn = document.getElementById('tabReplBtn');
  const restartReplBtn = document.getElementById('restartReplBtn');
  const helpBtn = document.getElementById('helpBtn');
  const helpModalEl = document.getElementById('helpModal');
  const helpModalTitleEl = document.getElementById('helpModalTitle');
  const helpModalBodyEl = document.getElementById('helpModalBody');
  const closeHelpModalBtn = document.getElementById('closeHelpModalBtn');

  const statusPillEl = document.getElementById('statusPill');
  const statusTextEl = document.getElementById('statusText');
  const metricTimeLabelEl = document.getElementById('metricTimeLabel');
  const metricTimeValEl = document.getElementById('metricTimeVal');
  const metricMemLabelEl = document.getElementById('metricMemLabel');
  const metricMemValEl = document.getElementById('metricMemVal');

  const clearConsoleBtn = document.getElementById('clearConsoleBtn');
  const consoleBodyEl = document.getElementById('consoleBody');
  const consoleOutputEl = document.getElementById('consoleOutput');
  const shellPromptRowEl = document.getElementById('shellPromptRow');
  const ps1PathEl = document.getElementById('ps1Path');
  const terminalCmdInputEl = document.getElementById('terminalCmdInput');

  const replBodyEl = document.getElementById('replBody');
  const replBannerEl = document.getElementById('replBanner');
  const replOutputEl = document.getElementById('replOutput');
  const replPromptRowEl = document.getElementById('replPromptRow');
  const replPsEl = document.getElementById('replPs');
  const replCmdInputEl = document.getElementById('replCmdInput');

  // ---------------- STORAGE & CONTROLLED CACHE EXPIRATION (6 HOURS) ----------------
  const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // Auto-clear project cache after 6 hours of inactivity
  let lastActivityWriteMs = 0;

  function loadStorage(key, fallback) {
    try {
      const val = localStorage.getItem(STORAGE_PREFIX + key);
      return val !== null ? val : fallback;
    } catch {
      return fallback;
    }
  }

  function saveStorage(key, value) {
    try {
      localStorage.setItem(STORAGE_PREFIX + key, String(value));
    } catch {
      // ignore quota errors
    }
  }

  function removeStorage(key) {
    try {
      localStorage.removeItem(STORAGE_PREFIX + key);
    } catch {
      // ignore
    }
  }

  function clearProjectCacheStorage() {
    for (const lang of ['python', 'cpp', 'c']) {
      removeStorage('ws_' + lang);
    }
    removeStorage('last_active');
  }

  function touchSessionActivity(force = false) {
    const now = Date.now();
    if (!force && now - lastActivityWriteMs < 5000) return;
    lastActivityWriteMs = now;
    saveStorage('last_active', String(now));
  }

  function expireStaleProjectCacheIfNeeded() {
    const raw = loadStorage('last_active', '');
    const lastActive = raw ? Number(raw) : 0;
    if (lastActive > 0 && Number.isFinite(lastActive) && Date.now() - lastActive > CACHE_TTL_MS) {
      clearProjectCacheStorage();
    }
    touchSessionActivity(true);
  }

  expireStaleProjectCacheIfNeeded();

  function createDefaultWorkspace(lang) {
    const mainFile = LANG_META[lang].file;
    return {
      files: {
        [mainFile]: TEMPLATES[lang],
        'input.txt': DEFAULT_INPUT_TXT,
      },
      dirs: [],
      activeFile: mainFile,
      cwd: '',
      compiledBins: {},
      inputUsed: false,
    };
  }

  function loadWorkspaces() {
    const out = {};
    for (const lang of ['python', 'cpp', 'c']) {
      const mainFile = LANG_META[lang].file;
      const raw = loadStorage('ws_' + lang, '');
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed.files === 'object') {
            const files = {
              [mainFile]: TEMPLATES[lang],
              'input.txt': DEFAULT_INPUT_TXT,
              ...parsed.files,
            };
            const activeFile = files[parsed.activeFile] !== undefined ? parsed.activeFile : mainFile;
            out[lang] = {
              files,
              dirs: Array.isArray(parsed.dirs) ? parsed.dirs : [],
              activeFile,
              cwd: '',
              compiledBins: {},
              inputUsed: Boolean(parsed.inputUsed),
            };
            continue;
          }
        } catch {
          // fallback
        }
      }
      out[lang] = createDefaultWorkspace(lang);
    }
    return out;
  }

  // ---------------- STATE ----------------
  const state = {
    theme: loadStorage('theme', 'light'),
    locale: loadStorage('locale', 'uk'),
    lang: loadStorage('lang', 'python'),
    layout: loadStorage('layout_v5', 'stack-bottom'),
    mode: loadStorage('mode', 'interactive'),
    zoom: parseInt(loadStorage('zoom', '100'), 10) || 100,
    termZoom: parseInt(loadStorage('termZoom', '100'), 10) || 100,
    splitMain: parseFloat(loadStorage('splitMain', '56')) || 56,
    splitStdin: parseFloat(loadStorage('splitStdin', '34')) || 34,
    splitPlot: parseFloat(loadStorage('splitPlot', '45')) || 45,
    plotOpen: false,
    plots: [],
    plotIndex: 0,
    clearPlotsOnNextImage: false,
    collapsed: { editor: false, stdin: false, plot: false, console: false },
    maximizedPane: null,
    workspaces: loadWorkspaces(),
    presentationMode: false,
    savedZoomBeforePres: null,
    savedTermZoomBeforePres: null,
    isRunning: false,
    waitingInput: false,
    cmdHistory: [],
    historyIdx: -1,
    consoleTab: 'terminal',
    pyVersion: '3.12.7',
    replMore: false,
    replRunning: false,
    replHistory: [],
    replHistoryIdx: -1,
    replLastLine: '',
    replQueue: [],
  };

  if (!LANG_META[state.lang]) state.lang = 'python';

  function ws() {
    return state.workspaces[state.lang];
  }

  function isProtectedFile(relPath) {
    return relPath === LANG_META[state.lang].file || relPath === 'input.txt';
  }

  function persistWorkspace(lang = state.lang) {
    const w = state.workspaces[lang];
    try {
      saveStorage(
        'ws_' + lang,
        JSON.stringify({
          files: w.files,
          dirs: w.dirs,
          activeFile: w.activeFile,
          inputUsed: Boolean(w.inputUsed),
        })
      );
      touchSessionActivity();
    } catch {
      // ignore storage quota
    }
  }

  function markInputUsed() {
    const w = ws();
    if (!w.inputUsed) {
      w.inputUsed = true;
      persistWorkspace();
    }
  }

  function normalizePath(inputPath, baseDir = ws().cwd) {
    let raw = (inputPath || '').trim();
    if (!raw || raw === '~' || raw === '~/code' || raw === '/root/code') return '';
    if (raw.startsWith('~/code/')) raw = raw.slice(7);
    else if (raw.startsWith('/root/code/')) raw = raw.slice(11);
    else if (raw.startsWith('/')) raw = raw.slice(1);
    else if (baseDir) raw = baseDir + '/' + raw;

    const segs = [];
    for (const part of raw.split('/')) {
      if (!part || part === '.') continue;
      if (part === '..') segs.pop();
      else segs.push(part);
    }
    return segs.join('/');
  }

  function ensureParentDirs(relPath) {
    const w = ws();
    const parts = relPath.split('/');
    parts.pop();
    let acc = '';
    for (const p of parts) {
      acc = acc ? `${acc}/${p}` : p;
      if (!w.dirs.includes(acc)) w.dirs.push(acc);
    }
  }

  function isDirectory(relPath) {
    if (relPath === '') return true;
    return ws().dirs.includes(relPath);
  }

  function vfsWriteFile(relPath, content) {
    const w = ws();
    const clean = normalizePath(relPath, '');
    if (!clean) return;
    ensureParentDirs(clean);
    w.files[clean] = content;
    persistWorkspace();

    if (clean === 'input.txt') {
      w.inputUsed = true;
      if (stdinInputEl.value !== content) {
        stdinInputEl.value = content;
        updateStdinMeta();
      }
      persistWorkspace();
    }
    if (clean === w.activeFile && editor.getValue() !== content) {
      suppressEditorChange = true;
      editor.setValue(content);
      suppressEditorChange = false;
    }
    renderFileMenu();
  }

  function vfsDeletePath(relPath, recursive = false) {
    const w = ws();
    if (isProtectedFile(relPath)) {
      return { ok: false, err: `rm: cannot remove '${relPath}': protected project file` };
    }
    if (w.files[relPath] !== undefined) {
      delete w.files[relPath];
      if (w.activeFile === relPath) openFileInEditor(LANG_META[state.lang].file);
      persistWorkspace();
      renderFileMenu();
      return { ok: true };
    }
    if (w.compiledBins[relPath]) {
      delete w.compiledBins[relPath];
      return { ok: true };
    }
    if (isDirectory(relPath)) {
      const prefix = relPath + '/';
      const hasChildren =
        Object.keys(w.files).some((f) => f.startsWith(prefix)) ||
        w.dirs.some((d) => d.startsWith(prefix));
      if (hasChildren && !recursive) {
        return { ok: false, err: `rm: cannot remove '${relPath}': Is a directory (use rm -r)` };
      }
      for (const f of Object.keys(w.files)) {
        if (f.startsWith(prefix) && !isProtectedFile(f)) delete w.files[f];
      }
      w.dirs = w.dirs.filter((d) => d !== relPath && !d.startsWith(prefix));
      if (w.cwd === relPath || w.cwd.startsWith(prefix)) {
        w.cwd = '';
        updatePs1Path();
      }
      if (w.activeFile.startsWith(prefix)) openFileInEditor(LANG_META[state.lang].file);
      persistWorkspace();
      renderFileMenu();
      return { ok: true };
    }
    return { ok: false, err: `rm: cannot remove '${relPath}': No such file or directory` };
  }

  function mergeVfsFromPython(newVfs) {
    if (!newVfs || typeof newVfs.files !== 'object' || state.lang !== 'python') return;
    const w = ws();
    const mergedFiles = { ...w.files };
    for (const [k, v] of Object.entries(newVfs.files)) {
      mergedFiles[k] = v;
    }
    w.files = mergedFiles;
    w.dirs = Array.from(new Set([...w.dirs, ...(newVfs.dirs || [])]));
    persistWorkspace();

    if (mergedFiles['input.txt'] !== undefined && stdinInputEl.value !== mergedFiles['input.txt']) {
      stdinInputEl.value = mergedFiles['input.txt'];
      updateStdinMeta();
    }
    if (mergedFiles[w.activeFile] !== undefined && editor.getValue() !== mergedFiles[w.activeFile]) {
      suppressEditorChange = true;
      editor.setValue(mergedFiles[w.activeFile]);
      suppressEditorChange = false;
    }
    renderFileMenu();
  }

  // ---------------- WORKER & IPC STATE ----------------
  const textEncoder = new TextEncoder();
  const forceNoSab = new URLSearchParams(window.location.search).has('nosab');
  const hasSAB = !forceNoSab && typeof SharedArrayBuffer !== 'undefined' && window.crossOriginIsolated;
  const sharedBuffer = hasSAB ? new SharedArrayBuffer(131072) : null;
  const ctrlArray = sharedBuffer ? new Int32Array(sharedBuffer, 0, 2) : null;
  const dataArray = sharedBuffer ? new Uint8Array(sharedBuffer, 8) : null;

  let pyWorker = null;
  let cppWorker = null;
  let activeWorkerLang = null;
  const runtimeState = { python: 'idle', cpp: 'idle' };
  let currentRunPromiseResolve = null;
  let compileReqCounter = 0;
  const pendingCompiles = new Map();
  let skulptLoaded = false;
  let pendingFallbackResolver = null;
  let fallbackAborted = false;
  let abortPipeline = false;
  let suppressEditorChange = false;
  let activeInlineInputEl = null;
  let activeInlineWrapEl = null;
  let activeStdinReq = null;
  let swKeepaliveTimer = null;
  let activeHelpModalKind = null;

  function hasAndroidStdinBridge() {
    try {
      return !!(
        window.AndroidIDE &&
        typeof window.AndroidIDE.hasStdinBridge === 'function' &&
        window.AndroidIDE.hasStdinBridge()
      );
    } catch {
      return false;
    }
  }

  function stopSwKeepalive() {
    if (swKeepaliveTimer) {
      clearInterval(swKeepaliveTimer);
      swKeepaliveTimer = null;
    }
  }

  function startSwKeepalive() {
    stopSwKeepalive();
    swKeepaliveTimer = setInterval(() => {
      if (!state.waitingInput) {
        stopSwKeepalive();
        return;
      }
      fetch('./__ide_sw_stdin__?ping=1', { cache: 'no-store' }).catch(() => {});
    }, 15000);
  }

  function deliverSwStdinReply(id, value, eof) {
    if (!id) return;
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({
          type: 'stdin_reply',
          id,
          value,
          eof: !!eof,
        });
      }
    } catch {
      // fall through to fetch relay
    }
    fetch('./__ide_sw_stdin_reply__', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, value, eof: !!eof }),
      cache: 'no-store',
    }).catch(() => {});
  }

  function cancelAllPendingStdinTransports() {
    stopSwKeepalive();
    activeStdinReq = null;
    if (hasAndroidStdinBridge()) {
      try {
        window.AndroidIDE.cancelAllStdin();
      } catch {
        // ignore
      }
    }
    if (navigator.serviceWorker && navigator.serviceWorker.controller) {
      try {
        navigator.serviceWorker.controller.postMessage({ type: 'stdin_cancel_all' });
      } catch {
        // ignore
      }
      fetch('./__ide_sw_stdin_reply__', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cancelAll: true }),
        cache: 'no-store',
      }).catch(() => {});
    }
  }

  function t() {
    return I18N[state.locale] || I18N.uk;
  }

  // ---------------- CODEMIRROR ----------------
  function modeForFilename(filename) {
    if (filename.endsWith('.py')) return 'python';
    if (/\.(cpp|cc|cxx|hpp|hh)$/i.test(filename)) return 'text/x-c++src';
    if (/\.(c|h)$/i.test(filename)) return 'text/x-csrc';
    return 'text/plain';
  }

  function langLabelForFilename(filename) {
    if (filename.endsWith('.py')) return 'Python';
    if (/\.(cpp|cc|cxx|hpp|hh)$/i.test(filename)) return 'C++';
    if (/\.(c|h)$/i.test(filename)) return 'C';
    return t().fileTypeText;
  }

  const editor = CodeMirror(editorHostEl, {
    value: ws().files[ws().activeFile] || '',
    mode: modeForFilename(ws().activeFile),
    lineNumbers: true,
    styleActiveLine: true,
    matchBrackets: true,
    autoCloseBrackets: true,
    indentUnit: 4,
    tabSize: 4,
    indentWithTabs: false,
    lineWrapping: false,
    extraKeys: {
      Tab: (cm) => {
        if (cm.somethingSelected()) cm.indentSelection('add');
        else cm.replaceSelection('    ', 'end');
      },
      'Shift-Tab': (cm) => cm.indentSelection('subtract'),
      'Ctrl-Enter': () => toggleRunOrStop(),
      'Cmd-Enter': () => toggleRunOrStop(),
      'Ctrl-/': 'toggleComment',
      'Cmd-/': 'toggleComment',
    },
  });

  editor.on('change', () => {
    if (suppressEditorChange) return;
    const w = ws();
    const val = editor.getValue();
    w.files[w.activeFile] = val;
    persistWorkspace();
    if (w.activeFile === 'input.txt') {
      w.inputUsed = true;
      persistWorkspace();
      if (stdinInputEl.value !== val) {
        stdinInputEl.value = val;
        updateStdinMeta();
      }
    }
  });

  editor.on('cursorActivity', () => {
    const pos = editor.getCursor();
    cursorPosLabelEl.textContent = `Ln ${pos.line + 1}, Col ${pos.ch + 1}`;
  });

  // Populate static icons & flags
  langMenuEl.querySelectorAll('[data-icon]').forEach((el) => {
    const k = el.dataset.icon;
    if (LANG_META[k]) el.innerHTML = LANG_META[k].iconSvg;
  });

  localeMenuEl.querySelectorAll('[data-flag]').forEach((el) => {
    const k = el.dataset.flag;
    if (FLAGS[k]) el.innerHTML = FLAGS[k];
  });

  // ---------------- UI APPLY ----------------
  function applyLocale(locale) {
    state.locale = locale === 'en' ? 'en' : 'uk';
    htmlEl.lang = state.locale;
    saveStorage('locale', state.locale);

    localeTriggerFlagEl.innerHTML = FLAGS[state.locale];
    localeTriggerLabelEl.textContent = t().localeCode;

    localeMenuEl.querySelectorAll('[data-locale]').forEach((opt) => {
      const active = opt.dataset.locale === state.locale;
      opt.classList.toggle('active', active);
      opt.setAttribute('aria-selected', String(active));
    });

    const d = t();
    localeOptUkEl.textContent = d.localeOptUk;
    localeOptEnEl.textContent = d.localeOptEn;
    runLabelEl.textContent = state.isRunning ? d.stop : d.run;
    runBtn.title = state.isRunning ? d.stopTitle : d.runTitle;
    stdinPaneTitleEl.textContent = d.stdinPaneTitle;
    stdinHelpBtn.title = d.stdinHelpTitle;
    stdinInputEl.removeAttribute('placeholder');
    tabTerminalBtn.textContent = d.consoleTitle;
    tabReplBtn.textContent = d.tabRepl;
    tabReplBtn.title = d.tabReplTitle;
    restartReplBtn.title = d.restartReplTitle;
    restartReplBtn.setAttribute('aria-label', d.restartReplTitle);
    appHelpBtn.title = d.appHelpTitle;
    appHelpBtn.setAttribute('aria-label', d.appHelpTitle);
    modeInteractiveBtn.textContent = d.modeInteractive;
    modeInteractiveBtn.title = d.modeInteractiveTitle;
    modeStdinBtn.textContent = d.modeStdin;
    modeStdinBtn.title = d.modeStdinTitle;
    resetCodeBtn.textContent = d.sample;
    resetCodeBtn.title = d.sampleTitle;
    clearCodeBtn.textContent = d.clearCode;
    clearCodeBtn.title = d.clearCodeTitle;
    copyCodeBtn.title = d.copyTitle;
    copyCodeBtn.setAttribute('aria-label', d.copyTitle);
    downloadCodeBtn.title = d.downloadFileTitle;
    downloadCodeBtn.setAttribute('aria-label', d.downloadFileTitle);
    downloadProjectBtn.title = d.downloadProjectTitle;
    downloadProjectBtn.setAttribute('aria-label', d.downloadProjectTitle);
    projectModalTitleEl.textContent = d.projectModalTitle;
    projectNameLabelEl.textContent = d.projectNameLabel;
    projectFilesHeadingEl.textContent = d.projectFilesHeading;
    cancelProjectModalBtn.textContent = d.cancel;
    confirmProjectDownloadBtn.textContent = d.confirmDownloadZip;
    clearStdinBtn.title = d.clear;
    clearStdinBtn.setAttribute('aria-label', d.clear);
    clearConsoleBtn.title = d.clear;
    clearConsoleBtn.setAttribute('aria-label', d.clear);
    closeStdinBtn.title = d.close;
    plotPaneTitleEl.textContent = d.plotPaneTitle;
    downloadPlotBtn.title = d.downloadPlotTitle;
    downloadPlotBtn.setAttribute('aria-label', d.downloadPlotTitle);
    closePlotBtn.title = d.closePlotTitle;
    closePlotBtn.setAttribute('aria-label', d.closePlotTitle);
    resetProjectBtn.title = d.resetProjectTitle;
    resetProjectBtn.setAttribute('aria-label', d.resetProjectTitle);
    syncPaneWindowStates();
    newFileLabelEl.textContent = d.newFile;
    uploadFileLabelEl.textContent = d.uploadFile;
    themeBtn.title = d.themeTitle;
    updatePresentationUI();
    updateFullscreenUI();
    mainSplitterEl.title = d.splitterTitle;
    zoomResetBtn.title = d.zoomResetTitle;
    termZoomResetBtn.title = d.zoomResetTitle;
    metricTimeLabelEl.textContent = d.metricTime;
    metricMemLabelEl.textContent = d.metricMem;
    editorLangMetaEl.textContent = langLabelForFilename(ws().activeFile);

    helpBtn.title = d.helpTitle;
    if (activeHelpModalKind && !helpModalEl.hidden) {
      renderHelpModalContent(activeHelpModalKind);
    }

    layoutSwitchEl.querySelectorAll('[data-layout]').forEach((btn) => {
      const title = d.layoutTitles[btn.dataset.layout] || '';
      btn.title = title;
      btn.setAttribute('aria-label', title);
    });

    if (!state.isRunning) syncIdleRuntimeStatus();
    updateStdinMeta();
  }

  function updatePresentationUI() {
    const active = state.presentationMode;
    const d = t();
    htmlEl.classList.toggle('is-presentation-mode', active);
    presentationBtn.setAttribute('aria-pressed', String(active));
    const label = active ? d.presentationExitTitle : d.presentationEnterTitle;
    presentationBtn.title = label;
    presentationBtn.setAttribute('aria-label', label);
  }

  function togglePresentationMode() {
    closeAllPopovers();
    if (!state.presentationMode) {
      state.savedZoomBeforePres = state.zoom;
      state.savedTermZoomBeforePres = state.termZoom;
      state.presentationMode = true;
      updatePresentationUI();
      applyZoom(140, { persist: false });
      applyTermZoom(140, { persist: false });

      // Automatically enter fullscreen when starting Presentation Mode
      if (!isFullscreenActive()) {
        const el = document.documentElement;
        const req = el.requestFullscreen || el.webkitRequestFullscreen;
        if (req && document.fullscreenEnabled !== false) {
          Promise.resolve(req.call(el))
            .then(() => updateFullscreenUI())
            .catch(() => {});
        }
      }
    } else {
      state.presentationMode = false;
      updatePresentationUI();
      applyZoom(state.savedZoomBeforePres ?? 100, { persist: false });
      applyTermZoom(state.savedTermZoomBeforePres ?? 100, { persist: false });

      // Automatically exit fullscreen when leaving Presentation Mode
      const nativeFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
      if (nativeFs) {
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (exit) exit.call(document).catch?.(() => {});
      }
      htmlEl.classList.remove('is-zen-fullscreen');
      updateFullscreenUI();
    }
    requestAnimationFrame(() => editor.refresh());
  }

  function isFullscreenActive() {
    return Boolean(
      document.fullscreenElement ||
        document.webkitFullscreenElement ||
        htmlEl.classList.contains('is-zen-fullscreen')
    );
  }

  function updateFullscreenUI() {
    const active = isFullscreenActive();
    const d = t();
    fullscreenBtn.classList.toggle('is-fullscreen', active);
    const label = active ? d.fullscreenExitTitle : d.fullscreenEnterTitle;
    fullscreenBtn.title = label;
    fullscreenBtn.setAttribute('aria-label', label);
  }

  function toggleFullscreen() {
    const nativeFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    if (nativeFs) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) exit.call(document).catch?.(() => {});
      htmlEl.classList.remove('is-zen-fullscreen');
      updateFullscreenUI();
      return;
    }

    if (htmlEl.classList.contains('is-zen-fullscreen')) {
      htmlEl.classList.remove('is-zen-fullscreen');
      updateFullscreenUI();
      requestAnimationFrame(() => editor.refresh());
      return;
    }

    const el = document.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (req && document.fullscreenEnabled !== false) {
      Promise.resolve(req.call(el))
        .then(() => updateFullscreenUI())
        .catch(() => {
          // Graceful tablet/iPad fallback when browser restricts Fullscreen API
          htmlEl.classList.add('is-zen-fullscreen');
          updateFullscreenUI();
          requestAnimationFrame(() => editor.refresh());
        });
    } else {
      htmlEl.classList.add('is-zen-fullscreen');
      updateFullscreenUI();
      requestAnimationFrame(() => editor.refresh());
    }
  }

  function runtimeKeyForLang(lang) {
    return lang === 'python' ? 'python' : 'cpp';
  }

  function syncIdleRuntimeStatus() {
    if (state.isRunning) return;
    const rk = runtimeKeyForLang(state.lang);
    const rs = runtimeState[rk];
    const d = t();
    if (rs === 'loading') {
      setStatus('loading', rk === 'python' ? d.loadingPython : d.loadingCpp);
    } else if (rs === 'ready') {
      setStatus('ready', d.ready);
    } else {
      setStatus('idle', d.ready);
    }
  }

  function preloadRuntime(kind) {
    if (kind === 'python' && !pyWorker && typeof Worker !== 'undefined') {
      try {
        runtimeState.python = 'loading';
        const w = getOrCreateWorker('python');
        w.postMessage({ type: 'init', sab: sharedBuffer });
        syncIdleRuntimeStatus();
      } catch {
        runtimeState.python = 'idle';
      }
    } else if (kind === 'cpp' && !cppWorker && typeof Worker !== 'undefined') {
      try {
        runtimeState.cpp = 'loading';
        const w = getOrCreateWorker('cpp');
        w.postMessage({ type: 'init', sab: sharedBuffer });
        syncIdleRuntimeStatus();
      } catch {
        runtimeState.cpp = 'idle';
      }
    }
  }

  function renderHelpModalContent(kind) {
    const d = t();
    helpModalBodyEl.innerHTML = '';

    if (kind === 'stdin') {
      helpModalTitleEl.textContent = d.stdinHelpTitle;
      helpModalBodyEl.innerHTML = d.stdinHelpHtml;
      return;
    }

    if (kind === 'app') {
      helpModalTitleEl.textContent = d.appHelpTitle;

      const overviewSec = document.createElement('div');
      overviewSec.className = 'help-section';
      const ul = document.createElement('ul');
      ul.className = 'help-list';
      for (const [title, desc] of d.appHelpOverview) {
        const li = document.createElement('li');
        const h = document.createElement('span');
        h.className = 'help-cmd';
        h.textContent = title;
        const p = document.createElement('span');
        p.className = 'help-desc';
        p.textContent = desc;
        li.appendChild(h);
        li.appendChild(p);
        ul.appendChild(li);
      }
      overviewSec.appendChild(ul);
      helpModalBodyEl.appendChild(overviewSec);

      const scSec = document.createElement('div');
      scSec.className = 'help-section';
      const scTitle = document.createElement('div');
      scTitle.className = 'help-section-title';
      scTitle.textContent = d.appHelpShortcutsTitle;
      scSec.appendChild(scTitle);

      const grid = document.createElement('div');
      grid.className = 'shortcut-grid';
      for (const [keys, label] of d.appHelpShortcuts) {
        const row = document.createElement('div');
        row.className = 'shortcut-row';
        const span = document.createElement('span');
        span.textContent = label;
        const kbd = document.createElement('kbd');
        kbd.textContent = keys;
        row.appendChild(span);
        row.appendChild(kbd);
        grid.appendChild(row);
      }
      scSec.appendChild(grid);
      helpModalBodyEl.appendChild(scSec);
      return;
    }

    // Default: terminal help
    helpModalTitleEl.textContent = d.helpTitle;
    for (const sec of d.helpSections) {
      const sectionEl = document.createElement('div');
      sectionEl.className = 'help-section';

      const heading = document.createElement('div');
      heading.className = 'help-section-title';
      heading.textContent = sec.title;
      sectionEl.appendChild(heading);

      const ul = document.createElement('ul');
      ul.className = 'help-list';
      for (const [cmd, desc] of sec.items) {
        const li = document.createElement('li');
        const code = document.createElement('span');
        code.className = 'help-cmd';
        code.textContent = cmd;
        const span = document.createElement('span');
        span.className = 'help-desc';
        span.textContent = desc;
        li.appendChild(code);
        li.appendChild(span);
        ul.appendChild(li);
      }

      sectionEl.appendChild(ul);
      helpModalBodyEl.appendChild(sectionEl);
    }
  }

  function openHelpModal(kind) {
    closeAllPopovers();
    activeHelpModalKind = kind;
    renderHelpModalContent(kind);
    helpModalEl.hidden = false;
  }

  function closeHelpModal() {
    helpModalEl.hidden = true;
    activeHelpModalKind = null;
  }

  function applyTheme(theme) {
    state.theme = theme === 'dark' ? 'dark' : 'light';
    htmlEl.setAttribute('data-theme', state.theme);
    saveStorage('theme', state.theme);
    if (metaThemeColorEl) {
      metaThemeColorEl.setAttribute('content', state.theme === 'dark' ? '#131720' : '#ffffff');
    }
    requestAnimationFrame(() => editor.refresh());
  }

  function applyZoom(zoomPct, { persist = true } = {}) {
    state.zoom = Math.min(180, Math.max(70, Math.round(zoomPct / 10) * 10));
    if (persist) saveStorage('zoom', String(state.zoom));
    const px = ((13.5 * state.zoom) / 100).toFixed(2);
    document.documentElement.style.setProperty('--editor-font-size', px + 'px');
    zoomResetBtn.textContent = state.zoom + '%';
    requestAnimationFrame(() => editor.refresh());
  }

  function applyTermZoom(zoomPct, { persist = true } = {}) {
    state.termZoom = Math.min(180, Math.max(70, Math.round(zoomPct / 10) * 10));
    if (persist) saveStorage('termZoom', String(state.termZoom));
    const px = ((13 * state.termZoom) / 100).toFixed(2);
    document.documentElement.style.setProperty('--term-font-size', px + 'px');
    termZoomResetBtn.textContent = state.termZoom + '%';
  }

  function applyLayout(layout) {
    const valid = ['side-right', 'stack-bottom', 'side-left', 'stack-top'];
    state.layout = valid.includes(layout) ? layout : 'stack-bottom';
    workspaceEl.setAttribute('data-layout', state.layout);
    saveStorage('layout_v5', state.layout);

    layoutSwitchEl.querySelectorAll('[data-layout]').forEach((btn) => {
      const active = btn.dataset.layout === state.layout;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    applySplitRatios();
    syncPaneWindowStates();
    requestAnimationFrame(() => editor.refresh());
  }

  function applySplitRatios() {
    document.documentElement.style.setProperty('--split-main', state.splitMain + '%');
    document.documentElement.style.setProperty('--split-stdin', state.splitStdin + '%');
    document.documentElement.style.setProperty('--split-plot', state.splitPlot + '%');
  }

  const PANE_ELS = {
    editor: editorPaneEl,
    stdin: stdinPaneEl,
    plot: plotPaneEl,
    console: consolePaneEl,
  };

  function isPaneVisible(key) {
    const el = PANE_ELS[key];
    return Boolean(el && !el.hidden);
  }

  function syncPaneWindowStates() {
    const d = t();
    const wsDir = getComputedStyle(workspaceEl).flexDirection;
    const isStackLayout = wsDir === 'column' || wsDir === 'column-reverse';
    const codeDir = getComputedStyle(codeAreaEl).flexDirection;
    const ioDir = getComputedStyle(ioAreaEl).flexDirection;
    const isCodeRow = codeDir === 'row' || codeDir === 'row-reverse';
    const isIoRow = ioDir === 'row' || ioDir === 'row-reverse';

    // Clear maximize if that pane was closed/hidden
    if (state.maximizedPane && !isPaneVisible(state.maximizedPane)) {
      state.maximizedPane = null;
    }

    if (state.maximizedPane) {
      workspaceEl.setAttribute('data-maximized', state.maximizedPane);
    } else {
      workspaceEl.removeAttribute('data-maximized');
    }

    const visibleCodePanes = ['editor', 'plot'].filter((k) => isPaneVisible(k));
    const visibleIoPanes = ['stdin', 'console'].filter((k) => isPaneVisible(k));

    const allCodeCollapsed =
      !state.maximizedPane &&
      visibleCodePanes.length > 0 &&
      visibleCodePanes.every((k) => state.collapsed[k]);
    const allIoCollapsed =
      !state.maximizedPane &&
      visibleIoPanes.length > 0 &&
      visibleIoPanes.every((k) => state.collapsed[k]);

    const someCodeCollapsed =
      !state.maximizedPane && !allCodeCollapsed && visibleCodePanes.some((k) => state.collapsed[k]);
    const someIoCollapsed =
      !state.maximizedPane && !allIoCollapsed && visibleIoPanes.some((k) => state.collapsed[k]);

    codeAreaEl.classList.toggle('is-area-collapsed-bar', allCodeCollapsed && isStackLayout);
    codeAreaEl.classList.toggle('is-area-collapsed-rail', allCodeCollapsed && !isStackLayout);
    codeAreaEl.classList.toggle('has-sibling-collapsed', someCodeCollapsed);

    ioAreaEl.classList.toggle('is-area-collapsed-bar', allIoCollapsed && isStackLayout);
    ioAreaEl.classList.toggle('is-area-collapsed-rail', allIoCollapsed && !isStackLayout);
    ioAreaEl.classList.toggle('has-sibling-collapsed', someIoCollapsed);

    workspaceEl.classList.toggle('has-code-collapsed', allCodeCollapsed);
    workspaceEl.classList.toggle('has-io-collapsed', allIoCollapsed);

    for (const [key, el] of Object.entries(PANE_ELS)) {
      const isMax = state.maximizedPane === key;
      const isCol = !isMax && Boolean(state.collapsed[key]);
      const inCodeArea = key === 'editor' || key === 'plot';
      const areaFullyCollapsed = inCodeArea ? allCodeCollapsed : allIoCollapsed;
      const areaIsRow = inCodeArea ? isCodeRow : isIoRow;

      // Collapsed orientation matches actual computed flex direction (handles mobile/tablet breakpoints too!)
      const useBar = isCol && (areaFullyCollapsed ? isStackLayout : !areaIsRow);
      const useRail = isCol && !useBar;

      el.classList.toggle('is-maximized', isMax);
      el.classList.toggle('is-collapsed', isCol);
      el.classList.toggle('is-collapsed-bar', useBar);
      el.classList.toggle('is-collapsed-rail', useRail);

      const colBtn = el.querySelector(`[data-pane-collapse="${key}"]`);
      if (colBtn) {
        const title = isCol ? d.paneExpandTitle : d.paneCollapseTitle;
        colBtn.title = title;
        colBtn.setAttribute('aria-label', title);
      }

      const maxBtn = el.querySelector(`[data-pane-max="${key}"]`);
      if (maxBtn) {
        const title = isMax ? d.paneRestoreTitle : d.paneMaxTitle;
        maxBtn.title = title;
        maxBtn.setAttribute('aria-label', title);
      }
    }

    requestAnimationFrame(() => editor.refresh());
  }

  function togglePaneCollapse(paneKey) {
    if (!PANE_ELS[paneKey]) return;
    if (state.maximizedPane === paneKey) {
      state.maximizedPane = null;
    }
    const nextCollapsed = !state.collapsed[paneKey];
    state.collapsed[paneKey] = nextCollapsed;

    // Never allow all visible panes to be collapsed simultaneously
    if (nextCollapsed) {
      const visibleKeys = ['editor', 'stdin', 'plot', 'console'].filter((k) => isPaneVisible(k));
      const anyExpanded = visibleKeys.some((k) => !state.collapsed[k]);
      if (!anyExpanded) {
        const fallback = paneKey === 'editor' ? 'console' : 'editor';
        state.collapsed[fallback] = false;
      }
    }

    syncPaneWindowStates();
  }

  function togglePaneMaximize(paneKey) {
    if (!PANE_ELS[paneKey] || !isPaneVisible(paneKey)) return;
    if (state.maximizedPane === paneKey) {
      state.maximizedPane = null;
    } else {
      state.collapsed[paneKey] = false;
      state.maximizedPane = paneKey;
    }
    syncPaneWindowStates();
  }

  function resetAllProjectsAndCache() {
    closeAllPopovers();
    if (!window.confirm(t().resetProjectConfirm)) return;

    if (state.isRunning || state.replRunning) stopExecution(false);
    clearProjectCacheStorage();

    state.workspaces = {
      python: createDefaultWorkspace('python'),
      cpp: createDefaultWorkspace('cpp'),
      c: createDefaultWorkspace('c'),
    };
    state.collapsed = { editor: false, stdin: false, plot: false, console: false };
    state.maximizedPane = null;
    state.cmdHistory = [];
    state.historyIdx = -1;
    state.replHistory = [];
    state.replHistoryIdx = -1;

    closePlotPane();
    consoleOutputEl.innerHTML = '';
    replOutputEl.innerHTML = '';
    if (pyWorker) {
      state.replMore = false;
      replPsEl.textContent = '>>>';
      replCmdInputEl.value = '';
      pyWorker.postMessage({ type: 'repl_reset' });
    }

    const w = ws();
    stdinInputEl.value = w.files['input.txt'] || '';
    updateStdinMeta();
    updatePs1Path();
    openFileInEditor(LANG_META[state.lang].file);
    renderFileMenu();
    syncSidePaneVisibility();
    syncIdleRuntimeStatus();
    updateMetrics(null, null);
    touchSessionActivity(true);
    editor.focus();
  }

  function syncSidePaneVisibility() {
    const showPlot = state.plotOpen && state.plots.length > 0;
    const showStdin = state.mode === 'stdin' && state.consoleTab !== 'repl';

    stdinPaneEl.hidden = !showStdin;
    stdinSplitterEl.hidden = !showStdin;
    plotPaneEl.hidden = !showPlot;
    plotSplitterEl.hidden = !showPlot;

    if (showStdin) {
      stdinInputEl.value = ws().files['input.txt'] || '';
      updateStdinMeta();
    }
    syncPaneWindowStates();
  }

  function isImageFilename(path) {
    return /\.(png|jpe?g|webp|bmp|gif)$/i.test(String(path || ''));
  }

  function isImageDataUrl(val) {
    return typeof val === 'string' && val.startsWith('data:image/') && val.includes(';base64,');
  }

  function dataUrlToBytes(dataUrl) {
    const commaIdx = String(dataUrl || '').indexOf(',');
    if (commaIdx < 0) return new Uint8Array(0);
    const b64 = dataUrl.slice(commaIdx + 1);
    const binStr = atob(b64);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) {
      bytes[i] = binStr.charCodeAt(i);
    }
    return bytes;
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error || new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
  }

  function downloadDataUrlAsFile(dataUrl, baseName = 'graphics') {
    if (!dataUrl || !dataUrl.includes(',')) return;
    try {
      const mimeMatch = dataUrl.match(/^data:([^;]+);base64,/);
      const mime = mimeMatch ? mimeMatch[1] : 'image/png';
      const extMap = {
        'image/png': 'png',
        'image/jpeg': 'jpg',
        'image/webp': 'webp',
        'image/bmp': 'bmp',
        'image/gif': 'gif',
      };
      const ext = extMap[mime] || 'png';
      const bytes = dataUrlToBytes(dataUrl);
      const blob = new Blob([bytes], { type: mime });
      const safeBase = String(baseName || 'graphics').replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9._-]+/g, '_') || 'graphics';
      triggerBlobDownload(blob, `${safeBase}.${ext}`, mime);
    } catch {
      // ignore
    }
  }

  function renderPlotPane() {
    if (!state.plotOpen || state.plots.length === 0) return;
    const idx = Math.max(0, Math.min(state.plots.length - 1, state.plotIndex));
    state.plotIndex = idx;
    const item = state.plots[idx];
    plotImageEl.src = item.dataUrl;

    if (item.title) {
      plotTitleHintEl.textContent = `(${item.title})`;
      plotTitleHintEl.hidden = false;
    } else {
      plotTitleHintEl.textContent = '';
      plotTitleHintEl.hidden = true;
    }

    const multi = state.plots.length > 1;
    plotNavEl.hidden = !multi;
    if (multi) {
      plotCounterEl.textContent = `${idx + 1} / ${state.plots.length}`;
      plotPrevBtn.disabled = idx === 0;
      plotNextBtn.disabled = idx === state.plots.length - 1;
    }
  }

  function openPlotWithImage(dataUrl, title = '', { replaceAll = false } = {}) {
    if (!dataUrl) return;
    if (replaceAll || state.clearPlotsOnNextImage) {
      state.plots = [];
      state.clearPlotsOnNextImage = false;
    }
    state.plots.push({ dataUrl, title: title ? String(title) : '' });
    state.plotIndex = state.plots.length - 1;
    state.plotOpen = true;
    state.collapsed.plot = false;
    if (state.maximizedPane && state.maximizedPane !== 'plot') {
      state.maximizedPane = null;
    }
    renderPlotPane();
    syncSidePaneVisibility();
  }

  function closePlotPane() {
    state.plotOpen = false;
    state.plots = [];
    state.plotIndex = 0;
    state.clearPlotsOnNextImage = false;
    plotTitleHintEl.textContent = '';
    plotTitleHintEl.hidden = true;
    plotImageEl.removeAttribute('src');
    syncSidePaneVisibility();
  }

  function downloadActivePlot() {
    const item = state.plots[state.plotIndex];
    if (!item || !item.dataUrl) return;
    const suffix = state.plots.length > 1 ? `_${state.plotIndex + 1}` : '';
    const base = item.title ? item.title : `graphics${suffix}_${Date.now()}`;
    downloadDataUrlAsFile(item.dataUrl, base);
  }

  function openFileInEditor(relPath) {
    const w = ws();
    const clean = normalizePath(relPath, '');
    if (w.files[clean] === undefined) return;

    // Open image files directly inside the Graphics viewer pane instead of CodeMirror
    if (isImageFilename(clean) || isImageDataUrl(w.files[clean])) {
      openPlotWithImage(w.files[clean], clean, { replaceAll: true });
      return;
    }

    w.activeFile = clean;
    persistWorkspace();

    fileLabelEl.textContent = clean;
    editorLangMetaEl.textContent = langLabelForFilename(clean);

    suppressEditorChange = true;
    editor.setOption('mode', modeForFilename(clean));
    editor.setValue(w.files[clean]);
    editor.clearHistory();
    suppressEditorChange = false;

    resetCodeBtn.hidden = clean !== LANG_META[state.lang].file;
    renderFileMenu();
    requestAnimationFrame(() => editor.refresh());
  }

  function syncLangIndicator(lang) {
    const meta = LANG_META[lang];
    langTriggerIconEl.innerHTML = meta.iconSvg;
    langTriggerLabelEl.textContent = meta.name;

    langMenuEl.querySelectorAll('[data-lang]').forEach((opt) => {
      const active = opt.dataset.lang === lang;
      opt.classList.toggle('active', active);
      opt.setAttribute('aria-selected', String(active));
    });
  }

  function syncConsoleTabsVisibility() {
    const isPy = state.lang === 'python';
    tabReplBtn.hidden = !isPy;
    consoleTabsEl.classList.toggle('is-single-tab', !isPy);
    if (!isPy && state.consoleTab === 'repl') {
      switchConsoleTab('terminal');
    } else {
      switchConsoleTab(state.consoleTab, { focus: false });
    }
  }

  function switchConsoleTab(tab, { focus = true } = {}) {
    const target = tab === 'repl' && state.lang === 'python' ? 'repl' : 'terminal';
    state.consoleTab = target;
    const isRepl = target === 'repl';

    tabTerminalBtn.classList.toggle('active', !isRepl);
    tabTerminalBtn.setAttribute('aria-selected', String(!isRepl));
    tabReplBtn.classList.toggle('active', isRepl);
    tabReplBtn.setAttribute('aria-selected', String(isRepl));

    consoleBodyEl.hidden = isRepl;
    replBodyEl.hidden = !isRepl;
    modeSwitchEl.hidden = isRepl;
    restartReplBtn.hidden = !isRepl;

    syncSidePaneVisibility();

    if (isRepl) {
      replBannerEl.textContent = `Python ${state.pyVersion}`;
      preloadRuntime('python');
      scrollConsoleToBottom('repl');
      if (focus && !state.replRunning && !state.waitingInput) {
        requestAnimationFrame(() => replCmdInputEl.focus());
      }
    } else {
      scrollConsoleToBottom('terminal');
      if (focus && !state.isRunning && !state.waitingInput) {
        requestAnimationFrame(() => terminalCmdInputEl.focus());
      }
    }
  }

  function applyLang(lang) {
    if (!LANG_META[lang]) return;
    if (state.isRunning || state.replRunning) stopExecution(false);

    state.lang = lang;
    saveStorage('lang', lang);
    syncLangIndicator(lang);
    if (lang !== 'python' && state.plotOpen) {
      closePlotPane();
    }
    syncConsoleTabsVisibility();

    const w = ws();
    stdinInputEl.value = w.files['input.txt'] || '';
    updateStdinMeta();
    updatePs1Path();
    openFileInEditor(w.activeFile || LANG_META[lang].file);
    preloadRuntime(runtimeKeyForLang(lang));
    syncIdleRuntimeStatus();
  }

  function applyMode(mode) {
    state.mode = mode === 'stdin' ? 'stdin' : 'interactive';
    saveStorage('mode', state.mode);

    modeSwitchEl.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === state.mode);
    });

    if (state.mode === 'stdin') {
      state.collapsed.stdin = false;
    }

    syncSidePaneVisibility();
  }

  function updateStdinMeta() {
    const val = stdinInputEl.value;
    const lines = val.length === 0 ? 0 : val.split('\n').length;
    stdinLinesMetaEl.textContent = t().lines(lines);
  }

  function updatePs1Path() {
    const c = ws().cwd;
    ps1PathEl.textContent = c ? `~/code/${c}` : '~/code';
  }

  function renderFileMenu() {
    const w = ws();
    const mainFile = LANG_META[state.lang].file;
    const files = Object.keys(w.files).sort((a, b) => {
      if (a === mainFile) return -1;
      if (b === mainFile) return 1;
      if (a === 'input.txt') return -1;
      if (b === 'input.txt') return 1;
      return a.localeCompare(b);
    });

    fileMenuListEl.innerHTML = '';
    for (const f of files) {
      const row = document.createElement('div');
      row.className = 'file-row' + (f === w.activeFile ? ' active' : '');
      row.dataset.file = f;

      const nameSpan = document.createElement('span');
      nameSpan.className = 'file-row-name';
      nameSpan.textContent = f;
      row.appendChild(nameSpan);

      if (!isProtectedFile(f)) {
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'file-del-btn';
        del.title = 'rm ' + f;
        del.textContent = '×';
        del.addEventListener('click', (ev) => {
          ev.stopPropagation();
          vfsDeletePath(f, false);
        });
        row.appendChild(del);
      }

      row.addEventListener('click', () => {
        openFileInEditor(f);
        closeAllPopovers();
      });

      fileMenuListEl.appendChild(row);
    }
  }

  function closeAllPopovers() {
    langMenuEl.hidden = true;
    langTriggerEl.setAttribute('aria-expanded', 'false');
    localeMenuEl.hidden = true;
    localeTriggerEl.setAttribute('aria-expanded', 'false');
    fileMenuEl.hidden = true;
    fileTriggerEl.setAttribute('aria-expanded', 'false');
  }

  // ---------------- METRICS FORMATTING ----------------
  function formatCpuTime(ms) {
    if (ms === null || ms === undefined) return '—';
    const d = t();
    if (ms < 1000) {
      const sec = (ms / 1000).toFixed(3);
      return `${sec} ${d.unitSec} (${ms} ${d.unitMs})`;
    }
    return `${(ms / 1000).toFixed(3)} ${d.unitSec}`;
  }

  function formatMemory(bytes) {
    if (bytes === null || bytes === undefined || bytes <= 0) return '—';
    const d = t();
    if (bytes < 1024) return `${bytes} ${d.unitB}`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} ${d.unitKB}`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} ${d.unitMB}`;
  }

  function updateMetrics(elapsedMs, peakMemoryBytes) {
    metricTimeValEl.textContent = formatCpuTime(elapsedMs);
    metricMemValEl.textContent = formatMemory(peakMemoryBytes);
  }

  // ---------------- TERMINAL OUTPUT & SEAMLESS INLINE STDIN ----------------
  function setStatus(stateKey, text) {
    statusPillEl.setAttribute('data-state', stateKey);
    statusTextEl.textContent = text;
  }

  function setRunningUI(running) {
    state.isRunning = running;
    const d = t();
    runBtn.classList.toggle('is-running', running);
    runLabelEl.textContent = running ? d.stop : d.run;
    runBtn.title = running ? d.stopTitle : d.runTitle;
    shellPromptRowEl.hidden = running;
    if (!running) {
      removeInlineInput();
      scrollConsoleToBottom('terminal');
    }
  }

  function setReplRunningUI(running) {
    state.replRunning = running;
    const d = t();
    const busy = running || state.isRunning;
    runBtn.classList.toggle('is-running', busy);
    runLabelEl.textContent = busy ? d.stop : d.run;
    runBtn.title = busy ? d.stopTitle : d.runTitle;
    replPromptRowEl.hidden = running;
    if (!running) {
      removeInlineInput();
      scrollConsoleToBottom('repl');
    }
  }

  function outputTargetFor(channel = 'terminal') {
    return channel === 'repl' ? replOutputEl : consoleOutputEl;
  }

  function bodyTargetFor(channel = 'terminal') {
    return channel === 'repl' ? replBodyEl : consoleBodyEl;
  }

  function clearConsole() {
    if (state.consoleTab === 'repl') {
      if (!state.replRunning) removeInlineInput();
      replOutputEl.innerHTML = '';
      if (!state.replRunning) {
        requestAnimationFrame(() => replCmdInputEl.focus());
      }
      return;
    }
    removeInlineInput();
    consoleOutputEl.innerHTML = '';
    if (!state.isRunning) {
      setStatus('idle', t().ready);
      updateMetrics(null, null);
      requestAnimationFrame(() => terminalCmdInputEl.focus());
    }
  }

  function appendCommandEcho(cmdText) {
    const line = document.createElement('div');
    line.className = 'out-cmd-line';
    const pathText = ws().cwd ? `~/code/${ws().cwd}` : '~/code';
    line.innerHTML =
      `<span class="ps1-user">root@proginschool</span><span class="ps1-sep">:</span><span class="ps1-path">${pathText}</span><span class="ps1-dollar"># </span>`;
    const cmdSpan = document.createElement('span');
    cmdSpan.textContent = cmdText;
    line.appendChild(cmdSpan);
    consoleOutputEl.appendChild(line);
    scrollConsoleToBottom('terminal');
  }

  function appendReplEcho(promptText, codeLine) {
    const line = document.createElement('div');
    line.className = 'repl-cmd-line';
    const ps = document.createElement('span');
    ps.className = 'repl-ps';
    ps.textContent = promptText;
    const codeSpan = document.createElement('span');
    codeSpan.textContent = codeLine;
    line.appendChild(ps);
    line.appendChild(codeSpan);
    replOutputEl.appendChild(line);
    scrollConsoleToBottom('repl');
  }

  function appendConsole(text, className = 'out-chunk', channel = 'terminal') {
    if (!text) return;
    const span = document.createElement('span');
    span.className = className;
    span.textContent = text;
    outputTargetFor(channel).appendChild(span);
    scrollConsoleToBottom(channel);
  }

  function appendErrorBlock(text, channel = 'terminal') {
    if (!text) return;
    const div = document.createElement('div');
    div.className = 'out-err-block';
    div.textContent = text.replace(/\n$/, '');
    outputTargetFor(channel).appendChild(div);
    scrollConsoleToBottom(channel);
  }

  function appendConsoleSystem(text, cls = 'out-sys', channel = 'terminal') {
    if (!text) return;
    const div = document.createElement('div');
    div.className = cls;
    div.textContent = text;
    outputTargetFor(channel).appendChild(div);
    scrollConsoleToBottom(channel);
  }

  function appendPlotImage(dataUrl, channel = 'repl', title = '') {
    const wrap = document.createElement('div');
    wrap.className = 'out-plot-wrap';

    const card = document.createElement('div');
    card.className = 'out-plot-card';

    if (title) {
      const cap = document.createElement('div');
      cap.className = 'out-plot-caption';
      cap.textContent = title;
      card.appendChild(cap);
    }

    const img = document.createElement('img');
    img.src = dataUrl;
    img.alt = title || 'Graphics output';

    const actions = document.createElement('div');
    actions.className = 'out-plot-actions';

    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'out-plot-dl';
    openBtn.title = t().openInGraphicsTitle;
    openBtn.innerHTML =
      `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>` +
      `<span>${t().openInGraphics}</span>`;
    openBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openPlotWithImage(dataUrl, title || '', { replaceAll: false });
    });

    const dl = document.createElement('button');
    dl.type = 'button';
    dl.className = 'out-plot-dl';
    dl.title = t().downloadPlotTitle;
    dl.innerHTML =
      `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>` +
      `<span>${t().downloadPng}</span>`;
    dl.addEventListener('click', (e) => {
      e.stopPropagation();
      downloadDataUrlAsFile(dataUrl, title || `console_plot_${Date.now()}`);
    });

    actions.appendChild(openBtn);
    actions.appendChild(dl);
    card.appendChild(img);
    card.appendChild(actions);
    wrap.appendChild(card);
    outputTargetFor(channel).appendChild(wrap);
    scrollConsoleToBottom(channel);
  }

  function scrollConsoleToBottom(channel = 'terminal') {
    const el = bodyTargetFor(channel);
    el.scrollTop = el.scrollHeight;
  }

  function removeInlineInput() {
    state.waitingInput = false;
    if (activeInlineWrapEl && activeInlineWrapEl.parentNode) {
      activeInlineWrapEl.parentNode.removeChild(activeInlineWrapEl);
    }
    if (activeInlineInputEl && activeInlineInputEl.parentNode) {
      activeInlineInputEl.parentNode.removeChild(activeInlineInputEl);
    }
    activeInlineWrapEl = null;
    activeInlineInputEl = null;
  }

  function showInlineTerminalInput(channel = 'terminal') {
    removeInlineInput();
    state.waitingInput = true;
    setStatus('waiting', t().waitingInput);

    const outTarget = outputTargetFor(channel);
    const bodyTarget = bodyTargetFor(channel);

    // Visual inline terminal text + blinking block cursor (no highlight, identical font/color)
    const wrap = document.createElement('span');
    wrap.className = 'term-inline-wrap';

    const beforeEl = document.createElement('span');
    const cursorEl = document.createElement('span');
    cursorEl.className = 'term-block-cursor';
    cursorEl.textContent = '\u00a0';
    const afterEl = document.createElement('span');

    wrap.appendChild(beforeEl);
    wrap.appendChild(cursorEl);
    wrap.appendChild(afterEl);

    // Off-screen textarea captures typing/IME/Cyrillic/arrows/Backspace/Paste without triggering Android password/card autofill
    const input = document.createElement('textarea');
    input.rows = 1;
    input.className = 'term-capture-input';
    input.id = 'termInlineInput';
    input.setAttribute('inputmode', 'text');
    input.setAttribute('enterkeyhint', 'send');
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('autocorrect', 'off');
    input.setAttribute('autocapitalize', 'off');
    input.setAttribute('spellcheck', 'false');
    input.setAttribute('data-form-type', 'other');
    input.setAttribute('data-lpignore', 'true');
    input.setAttribute('data-1p-ignore', 'true');
    input.setAttribute('aria-label', 'Terminal input');

    const syncVisual = () => {
      // Handle Android soft keyboards that insert '\n' via input event instead of keydown Enter
      if (input.value.includes('\n')) {
        input.value = input.value.replace(/\r?\n/g, '');
        submitInteractiveInput(false);
        return;
      }
      const val = input.value;
      const pos = input.selectionStart !== null ? input.selectionStart : val.length;
      beforeEl.textContent = val.slice(0, pos);
      if (pos < val.length) {
        cursorEl.textContent = val[pos];
        afterEl.textContent = val.slice(pos + 1);
      } else {
        cursorEl.textContent = '\u00a0';
        afterEl.textContent = '';
      }
      scrollConsoleToBottom(channel);
    };

    input.addEventListener('input', syncVisual);
    input.addEventListener('keyup', syncVisual);
    input.addEventListener('click', syncVisual);
    input.addEventListener('focus', () => wrap.classList.remove('is-unfocused'));
    input.addEventListener('blur', () => wrap.classList.add('is-unfocused'));

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submitInteractiveInput(false);
      } else if (e.key === 'd' && e.ctrlKey) {
        e.preventDefault();
        submitInteractiveInput(true);
      } else if (e.key === 'c' && e.ctrlKey) {
        e.preventDefault();
        stopExecution(true);
      } else {
        requestAnimationFrame(syncVisual);
      }
    });

    activeInlineWrapEl = wrap;
    activeInlineInputEl = input;
    outTarget.appendChild(wrap);
    bodyTarget.appendChild(input);
    scrollConsoleToBottom(channel);
    requestAnimationFrame(() => {
      input.focus();
      syncVisual();
    });
  }

  function submitInteractiveInput(isEof = false) {
    if (!state.waitingInput || !activeInlineInputEl) return;

    const value = isEof ? '' : activeInlineInputEl.value;
    const echoSpan = document.createElement('span');
    echoSpan.className = 'out-stdin';
    echoSpan.textContent = isEof ? '^D\n' : value + '\n';

    if (activeInlineWrapEl && activeInlineWrapEl.parentNode) {
      activeInlineWrapEl.parentNode.replaceChild(echoSpan, activeInlineWrapEl);
    }
    if (activeInlineInputEl.parentNode) {
      activeInlineInputEl.parentNode.removeChild(activeInlineInputEl);
    }
    activeInlineWrapEl = null;
    activeInlineInputEl = null;
    state.waitingInput = false;
    setStatus('running', t().running);
    scrollConsoleToBottom(state.replRunning ? 'repl' : 'terminal');

    if (pendingFallbackResolver) {
      const resolve = pendingFallbackResolver;
      pendingFallbackResolver = null;
      resolve(isEof ? null : value);
      return;
    }

    stopSwKeepalive();
    const req = activeStdinReq;
    activeStdinReq = null;

    if (req && req.transport === 'native' && req.reqId && hasAndroidStdinBridge()) {
      window.AndroidIDE.submitStdin(req.reqId, value, !!isEof);
      return;
    }

    if (req && req.transport === 'sw' && req.reqId) {
      deliverSwStdinReply(req.reqId, value, !!isEof);
      return;
    }

    if (ctrlArray && dataArray) {
      if (isEof) {
        Atomics.store(ctrlArray, 1, 0);
        Atomics.store(ctrlArray, 0, 2);
        Atomics.notify(ctrlArray, 0, 1);
      } else {
        const encoded = textEncoder.encode(value);
        const maxLen = Math.min(encoded.length, dataArray.length);
        dataArray.set(encoded.subarray(0, maxLen), 0);
        Atomics.store(ctrlArray, 1, maxLen);
        Atomics.store(ctrlArray, 0, 1);
        Atomics.notify(ctrlArray, 0, 1);
      }
    }
  }

  // ---------------- WORKERS ----------------
  function getOrCreateWorker(langKey) {
    if (langKey === 'python') {
      if (!pyWorker) {
        pyWorker = new Worker('./workers/py-worker.js?v=15');
        bindWorkerEvents(pyWorker, 'python');
      }
      return pyWorker;
    }
    if (!cppWorker) {
      cppWorker = new Worker('./workers/cpp-worker.js?v=14');
      bindWorkerEvents(cppWorker, 'cpp');
    }
    return cppWorker;
  }

  function resolveActiveRun(result) {
    if (currentRunPromiseResolve) {
      const fn = currentRunPromiseResolve;
      currentRunPromiseResolve = null;
      fn(result);
    }
  }

  function bindWorkerEvents(worker, workerKind) {
    worker.onmessage = (event) => {
      const msg = event.data || {};
      const ch = msg.channel === 'repl' ? 'repl' : 'terminal';
      switch (msg.type) {
        case 'status': {
          const d = t();
          let label = d.running;
          if (msg.textKey === 'loadingPython') {
            runtimeState.python = 'loading';
            label = d.loadingPython;
          } else if (msg.textKey === 'loadingCpp') {
            runtimeState.cpp = 'loading';
            label = d.loadingCpp;
          } else if (msg.textKey === 'loadingPackages') {
            label = d.loadingPackages(msg.packages || '');
          } else if (msg.text) {
            label = msg.text;
          }

          if ((state.isRunning || state.replRunning) && activeWorkerLang === workerKind) {
            setStatus(msg.state || 'running', label);
          } else if (!state.isRunning && !state.replRunning && runtimeKeyForLang(state.lang) === workerKind) {
            setStatus(msg.state || 'loading', label);
          }
          break;
        }
        case 'ready': {
          runtimeState[workerKind] = 'ready';
          if (workerKind === 'python' && msg.pyVersion) {
            state.pyVersion = msg.pyVersion;
            replBannerEl.textContent = `Python ${state.pyVersion}`;
          }
          if (!state.isRunning && !state.replRunning && runtimeKeyForLang(state.lang) === workerKind) {
            setStatus('ready', t().ready);
          }
          break;
        }
        case 'sys':
          if (state.isRunning || state.replRunning) appendConsoleSystem(msg.text, 'out-sys', ch);
          break;
        case 'stdout':
          appendConsole(msg.text, 'out-chunk', ch);
          break;
        case 'stderr':
          appendErrorBlock(msg.text, ch);
          break;
        case 'image':
          if (ch === 'repl') {
            appendPlotImage(msg.dataUrl, 'repl', msg.title || '');
          } else {
            openPlotWithImage(msg.dataUrl, msg.title || '');
          }
          break;
        case 'stdin_request':
          activeStdinReq = {
            reqId: msg.reqId || null,
            transport: msg.transport || 'sab',
          };
          if (activeStdinReq.transport === 'sw') {
            startSwKeepalive();
          }
          showInlineTerminalInput(ch);
          break;
        case 'stdin_unsupported':
          if (!state.isRunning || activeWorkerLang !== workerKind) break;
          activeWorkerLang = null;
          resolveActiveRun({ stdinUnsupported: true });
          break;
        case 'compile_done': {
          const resolver = pendingCompiles.get(msg.reqId);
          if (resolver) {
            pendingCompiles.delete(msg.reqId);
            resolver(msg);
          }
          break;
        }
        case 'done': {
          activeWorkerLang = null;
          if (msg.vfs) mergeVfsFromPython(msg.vfs);
          resolveActiveRun({
            exitCode: msg.exitCode,
            elapsedMs: msg.elapsedMs,
            peakMemoryBytes: msg.peakMemoryBytes,
            hasMetrics: true,
          });
          break;
        }
        case 'repl_done': {
          activeWorkerLang = null;
          if (msg.pyVersion) {
            state.pyVersion = msg.pyVersion;
            replBannerEl.textContent = `Python ${state.pyVersion}`;
          }
          if (msg.vfs) mergeVfsFromPython(msg.vfs);
          handleReplEvalFinished(msg);
          break;
        }
        case 'repl_reset_done': {
          if (msg.pyVersion) {
            state.pyVersion = msg.pyVersion;
            replBannerEl.textContent = `Python ${state.pyVersion}`;
          }
          break;
        }
        case 'repl_error': {
          activeWorkerLang = null;
          appendErrorBlock(msg.message || 'Python console error', 'repl');
          handleReplEvalFinished({ more: false, exitCode: 1, reset: false });
          break;
        }
        case 'error': {
          if (state.replRunning && activeWorkerLang === workerKind) {
            activeWorkerLang = null;
            appendErrorBlock(msg.message || 'Runtime error', 'repl');
            handleReplEvalFinished({ more: false, exitCode: 1, reset: false });
            break;
          }
          if (!state.isRunning || activeWorkerLang !== workerKind) break;
          activeWorkerLang = null;
          appendErrorBlock(msg.message || 'Runtime error');
          resolveActiveRun({ exitCode: 1, elapsedMs: 0, peakMemoryBytes: null });
          break;
        }
      }
    };

    worker.onerror = (err) => {
      if (state.replRunning && activeWorkerLang === workerKind) {
        activeWorkerLang = null;
        appendErrorBlock(`Runtime error (${workerKind}): ${err.message || 'unknown error'}`, 'repl');
        handleReplEvalFinished({ more: false, exitCode: 1, reset: false });
        return;
      }
      if (!state.isRunning || activeWorkerLang !== workerKind) return;
      activeWorkerLang = null;
      appendErrorBlock(`Runtime error (${workerKind}): ${err.message || 'unknown error'}`);
      resolveActiveRun({ exitCode: 1, elapsedMs: 0, peakMemoryBytes: null });
    };
  }

  function stopExecution(showMessage = true) {
    if (!state.isRunning && !state.replRunning) return;

    const wasRepl = state.replRunning;
    abortPipeline = true;
    fallbackAborted = true;
    state.replQueue = [];
    state.replMore = false;
    replPsEl.textContent = '>>>';
    removeInlineInput();
    cancelAllPendingStdinTransports();

    if (pendingFallbackResolver) {
      const resolve = pendingFallbackResolver;
      pendingFallbackResolver = null;
      resolve(null);
    }

    for (const [, resolver] of pendingCompiles) {
      resolver({ ok: false, aborted: true, error: '' });
    }
    pendingCompiles.clear();

    const terminatedKind = activeWorkerLang || (wasRepl ? 'python' : null);
    if (terminatedKind === 'python' && pyWorker) {
      pyWorker.terminate();
      pyWorker = null;
      runtimeState.python = 'idle';
    } else if (terminatedKind === 'cpp' && cppWorker) {
      cppWorker.terminate();
      cppWorker = null;
      runtimeState.cpp = 'idle';
    }

    activeWorkerLang = null;
    resolveActiveRun({ exitCode: 130, aborted: true, elapsedMs: 0, peakMemoryBytes: null });
    setRunningUI(false);
    setReplRunningUI(false);
    setStatus('idle', t().stopped);
    if (showMessage) appendConsoleSystem(t().stoppedMsg, 'out-sys', wasRepl ? 'repl' : 'terminal');
    if (wasRepl) {
      requestAnimationFrame(() => replCmdInputEl.focus());
    }
    if (terminatedKind) {
      setTimeout(() => preloadRuntime(terminatedKind), 150);
    }
  }

  // ---------------- SKULPT FALLBACK ----------------
  function loadScriptOnce(src) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) {
        resolve();
        return;
      }
      const s = document.createElement('script');
      s.src = src;
      s.crossOrigin = 'anonymous';
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('Failed to load ' + src));
      document.head.appendChild(s);
    });
  }

  async function runPythonSkulptFallback(code) {
    fallbackAborted = false;
    setStatus('loading', t().loadingPython);
    if (!skulptLoaded) {
      await loadScriptOnce('https://cdn.jsdelivr.net/npm/skulpt@1.2.0/dist/skulpt.min.js');
      await loadScriptOnce('https://cdn.jsdelivr.net/npm/skulpt@1.2.0/dist/skulpt-stdlib.js');
      skulptLoaded = true;
    }

    setStatus('running', t().running);
    const startTime = performance.now();
    Sk.configure({
      output: (text) => {
        if (!fallbackAborted) appendConsole(text, 'out-chunk');
      },
      read: (filename) => {
        const clean = String(filename || '').replace(/^\.\//, '');
        if (ws().files[clean] !== undefined) return ws().files[clean];
        if (!Sk.builtinFiles || !Sk.builtinFiles.files[filename]) throw `File not found: '${filename}'`;
        return Sk.builtinFiles.files[filename];
      },
      inputfun: (promptText) => {
        if (promptText) appendConsole(String(promptText), 'out-chunk');
        return new Promise((resolve, reject) => {
          showInlineTerminalInput();
          pendingFallbackResolver = (val) => {
            if (fallbackAborted || val === null) reject(new Sk.builtin.EOFError('EOF when reading a line'));
            else resolve(val);
          };
        });
      },
      inputfunTakesPrompt: true,
      __future__: Sk.python3,
    });

    try {
      await Sk.misceval.asyncToPromise(() => Sk.importMainWithBody('__main__', false, code, true));
      return { exitCode: 0, elapsedMs: Math.round(performance.now() - startTime), peakMemoryBytes: null, hasMetrics: true };
    } catch (err) {
      if (!fallbackAborted) appendErrorBlock(err.toString());
      return { exitCode: 1, elapsedMs: Math.round(performance.now() - startTime), peakMemoryBytes: null, hasMetrics: true };
    }
  }

  async function runPythonInWorker({ code, filename, argv, mode, stdin }) {
    const w = ws();
    state.clearPlotsOnNextImage = true;
    const res = await new Promise((resolve) => {
      currentRunPromiseResolve = resolve;
      const worker = getOrCreateWorker('python');
      activeWorkerLang = 'python';
      worker.postMessage({
        type: 'run',
        code,
        filename,
        argv,
        mode,
        stdin,
        vfs: { files: w.files, dirs: w.dirs },
        cwd: w.cwd,
        sab: sharedBuffer,
        preferNativeStdin: hasAndroidStdinBridge(),
      });
    });
    if (res && res.stdinUnsupported) {
      return runPythonSkulptFallback(code);
    }
    return res;
  }

  function compileCppInWorker({ code, compiler, filename }) {
    const w = ws();
    return new Promise((resolve) => {
      const reqId = ++compileReqCounter;
      pendingCompiles.set(reqId, resolve);
      const worker = getOrCreateWorker('cpp');
      activeWorkerLang = 'cpp';
      worker.postMessage({
        type: 'compile',
        reqId,
        code,
        compiler,
        filename,
        vfsFiles: w.files,
        cwd: w.cwd,
      });
    });
  }

  async function runCppInWorker({ code, compiler, filename, mode, stdin }) {
    const res = await new Promise((resolve) => {
      currentRunPromiseResolve = resolve;
      const worker = getOrCreateWorker('cpp');
      activeWorkerLang = 'cpp';
      worker.postMessage({
        type: 'run',
        code,
        compiler,
        filename,
        mode,
        stdin,
        sab: sharedBuffer,
        preferNativeStdin: hasAndroidStdinBridge(),
      });
    });
    if (res && res.stdinUnsupported) {
      appendErrorBlock(t().needHttpCpp);
      return { exitCode: 1, elapsedMs: 0, peakMemoryBytes: null };
    }
    return res;
  }

  // ---------------- SHELL PARSER & PER-PROJECT VFS COMMANDS ----------------
  function splitShellChain(raw) {
    const parts = [];
    let current = '';
    let quote = null;
    for (let i = 0; i < raw.length; i++) {
      const ch = raw[i];
      if (quote) {
        if (ch === '\\' && quote === '"' && i + 1 < raw.length) {
          current += ch + raw[++i];
        } else if (ch === quote) {
          quote = null;
          current += ch;
        } else {
          current += ch;
        }
      } else if (ch === '"' || ch === "'") {
        quote = ch;
        current += ch;
      } else if (ch === '&' && raw[i + 1] === '&') {
        parts.push({ cmd: current.trim(), op: '&&' });
        current = '';
        i++;
      } else if (ch === ';') {
        parts.push({ cmd: current.trim(), op: ';' });
        current = '';
      } else {
        current += ch;
      }
    }
    if (current.trim()) parts.push({ cmd: current.trim(), op: null });
    return parts;
  }

  function tokenizeCommand(cmdStr) {
    const tokens = [];
    let cur = '';
    let quote = null;
    let inToken = false;

    for (let i = 0; i < cmdStr.length; i++) {
      const ch = cmdStr[i];
      if (quote) {
        if (ch === '\\' && quote === '"' && i + 1 < cmdStr.length) {
          cur += cmdStr[++i];
        } else if (ch === quote) {
          quote = null;
        } else {
          cur += ch;
        }
      } else if (ch === '"' || ch === "'") {
        quote = ch;
        inToken = true;
      } else if (/\s/.test(ch)) {
        if (inToken) {
          tokens.push(cur);
          cur = '';
          inToken = false;
        }
      } else if (ch === '<' || ch === '>') {
        if (inToken) {
          tokens.push(cur);
          cur = '';
          inToken = false;
        }
        if (ch === '>' && cmdStr[i + 1] === '>') {
          tokens.push('>>');
          i++;
        } else {
          tokens.push(ch);
        }
      } else {
        cur += ch;
        inToken = true;
      }
    }
    if (inToken) tokens.push(cur);
    return tokens;
  }

  function listDirEntries(dirRel) {
    const w = ws();
    const prefix = dirRel ? dirRel + '/' : '';
    const entries = new Map();

    for (const d of w.dirs) {
      if (!d.startsWith(prefix)) continue;
      const rest = d.slice(prefix.length);
      if (!rest) continue;
      const name = rest.split('/')[0];
      entries.set(name, { name, isDir: true, exec: false, size: 4096 });
    }

    for (const [f, content] of Object.entries(w.files)) {
      if (!f.startsWith(prefix)) continue;
      const rest = f.slice(prefix.length);
      if (!rest) continue;
      if (rest.includes('/')) {
        const subDir = rest.split('/')[0];
        if (!entries.has(subDir)) entries.set(subDir, { name: subDir, isDir: true, exec: false, size: 4096 });
      } else {
        const byteSize = isImageDataUrl(content)
          ? Math.round((content.length - content.indexOf(',') - 1) * 0.75)
          : content.length;
        entries.set(rest, { name: rest, isDir: false, exec: false, size: byteSize });
      }
    }

    for (const [b, info] of Object.entries(w.compiledBins)) {
      if (!b.startsWith(prefix)) continue;
      const rest = b.slice(prefix.length);
      if (!rest || rest.includes('/')) continue;
      entries.set(rest, { name: rest, isDir: false, exec: true, size: Math.max(8192, info.source.length * 16) });
    }

    return Array.from(entries.values()).sort((a, b) => {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
  }

  async function executeSingleCommand(cmdStr) {
    const w = ws();
    const rawTokens = tokenizeCommand(cmdStr);
    if (rawTokens.length === 0) return { exitCode: 0 };

    let redirectStdinFile = null;
    let redirectOutFile = null;
    let redirectAppend = false;
    const tokens = [];

    for (let i = 0; i < rawTokens.length; i++) {
      if (rawTokens[i] === '<') {
        redirectStdinFile = rawTokens[++i] || '';
      } else if (rawTokens[i] === '>' || rawTokens[i] === '>>') {
        redirectAppend = rawTokens[i] === '>>';
        redirectOutFile = rawTokens[++i] || '';
      } else {
        tokens.push(rawTokens[i]);
      }
    }

    const cmd = tokens[0];
    const args = tokens.slice(1);

    if (cmd === 'clear') {
      consoleOutputEl.innerHTML = '';
      return { exitCode: 0 };
    }

    if (cmd === 'help') {
      const lines = [];
      for (const sec of t().helpSections) {
        lines.push(`[${sec.title}]`);
        for (const [c, desc] of sec.items) {
          lines.push(`  ${c}\n    ${desc}`);
        }
      }
      appendConsole(lines.join('\n') + '\n', 'out-chunk');
      return { exitCode: 0 };
    }

    if (cmd === 'pwd') {
      appendConsole((w.cwd ? `/root/code/${w.cwd}` : '/root/code') + '\n', 'out-chunk');
      return { exitCode: 0 };
    }

    if (cmd === 'cd') {
      const target = args[0] || '';
      const resolved = normalizePath(target);
      if (!isDirectory(resolved)) {
        appendErrorBlock(`bash: cd: ${target}: No such file or directory`);
        return { exitCode: 1 };
      }
      w.cwd = resolved;
      updatePs1Path();
      return { exitCode: 0 };
    }

    if (cmd === 'mkdir') {
      const dirs = args.filter((a) => !a.startsWith('-'));
      if (dirs.length === 0) {
        appendErrorBlock('mkdir: missing operand');
        return { exitCode: 1 };
      }
      for (const d of dirs) {
        const resolved = normalizePath(d);
        if (!resolved) continue;
        ensureParentDirs(resolved + '/_');
      }
      persistWorkspace();
      return { exitCode: 0 };
    }

    if (cmd === 'touch') {
      if (args.length === 0) {
        appendErrorBlock('touch: missing file operand');
        return { exitCode: 1 };
      }
      for (const f of args) {
        const resolved = normalizePath(f);
        if (!resolved) continue;
        if (w.files[resolved] === undefined) vfsWriteFile(resolved, '');
      }
      return { exitCode: 0 };
    }

    if (cmd === 'echo') {
      const outText = args.join(' ') + '\n';
      if (redirectOutFile !== null) {
        const resolved = normalizePath(redirectOutFile);
        if (!resolved) {
          appendErrorBlock('bash: syntax error near redirection');
          return { exitCode: 1 };
        }
        const prev = redirectAppend ? w.files[resolved] || '' : '';
        vfsWriteFile(resolved, prev + outText);
      } else {
        appendConsole(outText, 'out-chunk');
      }
      return { exitCode: 0 };
    }

    if (cmd === 'ls') {
      const longMode = args.some((a) => a.startsWith('-') && (a.includes('l') || a.includes('a')));
      const pathArg = args.find((a) => !a.startsWith('-'));
      const targetDir = pathArg ? normalizePath(pathArg) : w.cwd;

      if (!isDirectory(targetDir)) {
        if (w.files[targetDir] !== undefined) {
          appendConsole(targetDir + '\n', 'out-chunk');
          return { exitCode: 0 };
        }
        appendErrorBlock(`ls: cannot access '${pathArg}': No such file or directory`);
        return { exitCode: 2 };
      }

      const items = listDirEntries(targetDir);
      if (items.length === 0) return { exitCode: 0 };

      if (longMode) {
        const rows = items.map((it) => {
          const perm = it.isDir ? 'drwxr-xr-x' : it.exec ? '-rwxr-xr-x' : '-rw-r--r--';
          const suffix = it.isDir ? '/' : it.exec ? '*' : '';
          return `${perm} 1 root root ${String(it.size).padStart(6, ' ')} ${it.name}${suffix}`;
        });
        appendConsole(rows.join('\n') + '\n', 'out-chunk');
      } else {
        appendConsole(
          items.map((it) => it.name + (it.isDir ? '/' : it.exec ? '*' : '')).join('  ') + '\n',
          'out-chunk'
        );
      }
      return { exitCode: 0 };
    }

    if (cmd === 'cat') {
      if (args.length === 0) {
        appendErrorBlock('cat: missing file operand');
        return { exitCode: 1 };
      }
      for (const f of args) {
        const resolved = normalizePath(f);
        const content = w.files[resolved];
        if (content === undefined) {
          appendErrorBlock(`cat: ${f}: No such file or directory`);
          return { exitCode: 1 };
        }
        if (isImageDataUrl(content)) {
          appendConsole(`[binary image: ${f}]\n`, 'out-sys');
        } else {
          appendConsole(content + (content.endsWith('\n') ? '' : '\n'), 'out-chunk');
        }
      }
      return { exitCode: 0 };
    }

    if (cmd === 'rm' || cmd === 'rmdir') {
      const recursive = cmd === 'rm' && args.some((a) => a.startsWith('-') && (a.includes('r') || a.includes('R')));
      const targets = args.filter((a) => !a.startsWith('-'));
      if (targets.length === 0) {
        appendErrorBlock(`${cmd}: missing operand`);
        return { exitCode: 1 };
      }
      for (const target of targets) {
        const resolved = normalizePath(target);
        const res = vfsDeletePath(resolved, recursive);
        if (!res.ok) {
          appendErrorBlock(res.err);
          return { exitCode: 1 };
        }
      }
      return { exitCode: 0 };
    }

    if (cmd === 'cp' || cmd === 'mv') {
      if (args.length < 2) {
        appendErrorBlock(`${cmd}: missing destination file operand`);
        return { exitCode: 1 };
      }
      const src = normalizePath(args[0]);
      let dst = normalizePath(args[1]);
      if (w.files[src] === undefined) {
        appendErrorBlock(`${cmd}: cannot stat '${args[0]}': No such file or directory`);
        return { exitCode: 1 };
      }
      if (isDirectory(dst)) {
        const base = src.split('/').pop();
        dst = dst ? `${dst}/${base}` : base;
      }
      vfsWriteFile(dst, w.files[src]);
      if (cmd === 'mv' && !isProtectedFile(src)) {
        vfsDeletePath(src, false);
      }
      return { exitCode: 0 };
    }

    if (cmd === 'edit' || cmd === 'open' || cmd === 'nano') {
      if (args.length === 0) {
        appendErrorBlock(`${cmd}: missing file name`);
        return { exitCode: 1 };
      }
      const resolved = normalizePath(args[0]);
      if (w.files[resolved] === undefined) vfsWriteFile(resolved, '');
      openFileInEditor(resolved);
      editor.focus();
      return { exitCode: 0 };
    }

    // Python execution
    if (cmd === 'python' || cmd === 'python3') {
      if (args[0] === '--version' || args[0] === '-V') {
        appendConsole('Python 3.12.7 (Pyodide WebAssembly)\n', 'out-chunk');
        return { exitCode: 0 };
      }
      if (args.length === 0) {
        appendErrorBlock('usage: python main.py [args...]');
        return { exitCode: 2 };
      }

      const resolved = normalizePath(args[0]);
      const code = w.files[resolved];
      if (code === undefined) {
        appendErrorBlock(`python: can't open file '${args[0]}': [Errno 2] No such file or directory`);
        return { exitCode: 2 };
      }

      let effectiveMode = 'interactive';
      let stdinPayload = '';
      if (redirectStdinFile !== null) {
        const inResolved = normalizePath(redirectStdinFile);
        const redirected = w.files[inResolved];
        if (redirected === undefined) {
          appendErrorBlock(`bash: ${redirectStdinFile}: No such file or directory`);
          return { exitCode: 1 };
        }
        if (inResolved === 'input.txt') markInputUsed();
        effectiveMode = 'stdin';
        stdinPayload = redirected;
      } else if (state.mode === 'stdin') {
        markInputUsed();
        effectiveMode = 'stdin';
        stdinPayload = w.files['input.txt'] || '';
      }

      return await runPythonInWorker({
        code,
        filename: args[0],
        argv: [args[0], ...args.slice(1)],
        mode: effectiveMode,
        stdin: stdinPayload,
      });
    }

    // C++ / C compilation
    if (cmd === 'g++' || cmd === 'gcc') {
      if (args[0] === '--version' || args[0] === '-v') {
        appendConsole(
          cmd === 'g++'
            ? 'g++ (ProgInSchool Web C++ Runtime) 13.2.0\n'
            : 'gcc (ProgInSchool Web C Runtime) 13.2.0\n',
          'out-chunk'
        );
        return { exitCode: 0 };
      }

      let outName = 'main.out';
      const sourceFiles = [];
      for (let i = 0; i < args.length; i++) {
        const a = args[i];
        if (a === '-o') {
          if (!args[i + 1]) {
            appendErrorBlock(`${cmd}: error: missing filename after '-o'`);
            return { exitCode: 1 };
          }
          outName = args[++i];
        } else if (a.startsWith('-o') && a.length > 2) {
          outName = a.slice(2);
        } else if (a.startsWith('-')) {
          continue;
        } else {
          sourceFiles.push(a);
        }
      }

      if (sourceFiles.length === 0) {
        appendErrorBlock(`${cmd}: fatal error: no input files\ncompilation terminated.`);
        return { exitCode: 1 };
      }

      const srcResolved = normalizePath(sourceFiles[0]);
      const code = w.files[srcResolved];
      if (code === undefined) {
        appendErrorBlock(`${cmd}: error: ${sourceFiles[0]}: No such file or directory\n${cmd}: fatal error: no input files\ncompilation terminated.`);
        return { exitCode: 1 };
      }

      setStatus('running', t().compiling);
      const res = await compileCppInWorker({
        code,
        compiler: cmd,
        filename: sourceFiles[0],
      });

      if (res.aborted) return { exitCode: 130, aborted: true };
      if (!res.ok) {
        appendErrorBlock(res.error || `${cmd}: compilation failed`);
        return { exitCode: 1 };
      }

      const outResolved = normalizePath(outName);
      w.compiledBins[outResolved] = {
        lang: cmd === 'gcc' ? 'c' : 'cpp',
        compiler: cmd,
        filename: sourceFiles[0],
        source: res.expandedCode || code,
      };
      appendConsoleSystem(t().compiledOk(outName.replace(/^\.\//, ''), res.elapsedMs), 'out-ok');
      return { exitCode: 0, elapsedMs: res.elapsedMs };
    }

    // Execute compiled binary
    if (cmd.startsWith('./')) {
      const binResolved = normalizePath(cmd.slice(2));
      const bin = w.compiledBins[binResolved];
      if (!bin) {
        appendErrorBlock(`bash: ${cmd}: No such file or directory`);
        return { exitCode: 127 };
      }

      let effectiveMode = 'interactive';
      let stdinPayload = '';
      if (redirectStdinFile !== null) {
        const inResolved = normalizePath(redirectStdinFile);
        const redirected = w.files[inResolved];
        if (redirected === undefined) {
          appendErrorBlock(`bash: ${redirectStdinFile}: No such file or directory`);
          return { exitCode: 1 };
        }
        if (inResolved === 'input.txt') markInputUsed();
        effectiveMode = 'stdin';
        stdinPayload = redirected;
      } else if (state.mode === 'stdin') {
        markInputUsed();
        effectiveMode = 'stdin';
        stdinPayload = w.files['input.txt'] || '';
      }

      return await runCppInWorker({
        code: bin.source,
        compiler: bin.compiler,
        filename: bin.filename,
        mode: effectiveMode,
        stdin: stdinPayload,
      });
    }

    appendErrorBlock(`bash: ${cmd}: command not found`);
    return { exitCode: 127 };
  }

  async function executeTerminalLine(rawLine, { recordHistory = true } = {}) {
    const trimmed = rawLine.trim();
    if (!trimmed || state.isRunning) return;

    if (recordHistory) {
      if (state.cmdHistory[state.cmdHistory.length - 1] !== trimmed) {
        state.cmdHistory.push(trimmed);
      }
      state.historyIdx = state.cmdHistory.length;
    }

    appendCommandEcho(trimmed);
    abortPipeline = false;
    setRunningUI(true);
    setStatus('running', t().running);

    const chain = splitShellChain(trimmed);
    let lastResult = { exitCode: 0 };

    for (const step of chain) {
      if (abortPipeline) break;
      lastResult = await executeSingleCommand(step.cmd);
      if (abortPipeline || lastResult.aborted) break;
      if (step.op === '&&' && lastResult.exitCode !== 0) break;
    }

    if (!abortPipeline) {
      setRunningUI(false);
      if (lastResult.exitCode === 0) setStatus('done', t().exitOk);
      else setStatus('error', t().exitCode(lastResult.exitCode));

      if (lastResult.hasMetrics) {
        updateMetrics(lastResult.elapsedMs, lastResult.peakMemoryBytes);
      }
      requestAnimationFrame(() => terminalCmdInputEl.focus());
    }
  }

  // ---------------- PYTHON INTERACTIVE CONSOLE (REPL) ----------------
  function computeNextReplIndent(prevLine) {
    const match = String(prevLine || '').match(/^([ \t]*)/);
    let indent = match ? match[1] : '';
    const trimmed = String(prevLine || '').trim();
    if (trimmed.endsWith(':')) {
      indent += '    ';
    }
    return indent;
  }

  function handleReplEvalFinished(msg) {
    setReplRunningUI(false);

    if (msg.reset) {
      replOutputEl.innerHTML = '';
      state.replMore = false;
      state.replQueue = [];
      replPsEl.textContent = '>>>';
      replCmdInputEl.value = '';
      setStatus('ready', t().ready);
      scrollConsoleToBottom('repl');
      requestAnimationFrame(() => replCmdInputEl.focus());
      return;
    }

    state.replMore = Boolean(msg.more);
    replPsEl.textContent = state.replMore ? '...' : '>>>';

    if (msg.exitCode === 0) {
      setStatus('done', t().exitOk);
    } else {
      setStatus('error', t().exitCode(msg.exitCode || 1));
    }

    if (typeof msg.elapsedMs === 'number' && !state.replMore) {
      updateMetrics(msg.elapsedMs, null);
    }

    if (state.replQueue.length > 0) {
      processReplQueue();
      return;
    }

    if (state.replMore) {
      replCmdInputEl.value = computeNextReplIndent(state.replLastLine);
    } else {
      replCmdInputEl.value = '';
    }

    scrollConsoleToBottom('repl');
    requestAnimationFrame(() => {
      replCmdInputEl.focus();
      const len = replCmdInputEl.value.length;
      replCmdInputEl.setSelectionRange(len, len);
    });
  }

  function processReplQueue() {
    if (state.replRunning || state.isRunning || state.replQueue.length === 0) return;
    const line = state.replQueue.shift();
    state.replLastLine = line;

    const promptText = state.replMore ? '...' : '>>>';
    const displayLine = state.replMore && line.trim() === '' ? '' : line;
    appendReplEcho(promptText, displayLine);

    const w = ws();
    setReplRunningUI(true);
    setStatus('running', t().running);
    const worker = getOrCreateWorker('python');
    activeWorkerLang = 'python';
    worker.postMessage({
      type: 'repl_eval',
      line,
      vfs: { files: w.files, dirs: w.dirs },
      cwd: w.cwd,
      sab: sharedBuffer,
      preferNativeStdin: hasAndroidStdinBridge(),
    });
  }

  let lastReplSubmitMs = 0;

  function submitReplText(rawText) {
    if (state.replRunning || state.isRunning) return;
    const now = performance.now();
    const normalized = String(rawText ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    // Guard against virtual keyboards / IMEs that emit both input('\n') and keydown('Enter') back-to-back
    if (normalized === '' && now - lastReplSubmitMs < 120) return;
    lastReplSubmitMs = now;
    const lines = normalized.split('\n');

    for (const ln of lines) {
      if (ln.trim()) {
        if (state.replHistory[state.replHistory.length - 1] !== ln) {
          state.replHistory.push(ln);
        }
        state.replHistoryIdx = state.replHistory.length;
      }
      state.replQueue.push(ln);
    }

    processReplQueue();
  }

  function cancelReplBuffer() {
    if (state.replRunning) {
      stopExecution(true);
      return;
    }
    const promptText = state.replMore ? '...' : '>>>';
    appendReplEcho(promptText, replCmdInputEl.value);
    appendConsoleSystem('KeyboardInterrupt', 'out-sys', 'repl');
    replCmdInputEl.value = '';
    state.replQueue = [];
    state.replMore = false;
    replPsEl.textContent = '>>>';
    if (pyWorker) {
      pyWorker.postMessage({ type: 'repl_cancel' });
    }
    scrollConsoleToBottom('repl');
    requestAnimationFrame(() => replCmdInputEl.focus());
  }

  function restartRepl() {
    if (state.replRunning) {
      stopExecution(false);
    }
    state.replQueue = [];
    state.replMore = false;
    replPsEl.textContent = '>>>';
    replCmdInputEl.value = '';
    replOutputEl.innerHTML = '';
    replBannerEl.textContent = `Python ${state.pyVersion}`;
    if (pyWorker) {
      pyWorker.postMessage({ type: 'repl_reset' });
    } else {
      preloadRuntime('python');
    }
    setStatus('ready', t().ready);
    scrollConsoleToBottom('repl');
    requestAnimationFrame(() => replCmdInputEl.focus());
  }

  // ---------------- RUN BUTTON ----------------
  function toggleRunOrStop() {
    if (state.isRunning || state.replRunning) stopExecution(true);
    else runCurrentLanguage();
  }

  function runCurrentLanguage() {
    touchSessionActivity();
    if (state.consoleTab === 'repl') {
      switchConsoleTab('terminal', { focus: false });
    }
    if (state.collapsed.console) {
      state.collapsed.console = false;
      syncPaneWindowStates();
    }
    if (state.maximizedPane === 'editor' || state.maximizedPane === 'stdin') {
      state.maximizedPane = null;
      syncPaneWindowStates();
    }
    const redir = state.mode === 'stdin' ? ' < input.txt' : '';
    const active = ws().activeFile;

    let cmd;
    if (active.endsWith('.py')) {
      cmd = `python ${active}${redir}`;
    } else if (/\.(cpp|cc|cxx)$/i.test(active)) {
      cmd = `g++ ${active} && ./main.out${redir}`;
    } else if (active.endsWith('.c')) {
      cmd = `gcc ${active} && ./main.out${redir}`;
    } else if (state.lang === 'cpp') {
      cmd = `g++ main.cpp && ./main.out${redir}`;
    } else if (state.lang === 'c') {
      cmd = `gcc main.c && ./main.out${redir}`;
    } else {
      cmd = `python main.py${redir}`;
    }

    executeTerminalLine(cmd, { recordHistory: true });
  }

  // ---------------- TAB AUTOCOMPLETE ----------------
  function handleShellAutocomplete() {
    const val = terminalCmdInputEl.value;
    const parts = val.split(/\s+/);
    const last = parts[parts.length - 1] || '';

    const dirItems = listDirEntries(ws().cwd);
    const candidates = [
      'python', 'python3', 'g++', 'gcc', 'ls', 'cd', 'pwd', 'mkdir',
      'touch', 'echo', 'cat', 'rm', 'cp', 'mv', 'edit', 'clear', 'help',
      ...dirItems.map((it) => (it.exec ? './' + it.name : it.isDir ? it.name + '/' : it.name)),
    ];

    const matches = candidates.filter((c) => c.startsWith(last));
    if (matches.length === 1) {
      parts[parts.length - 1] = matches[0];
      terminalCmdInputEl.value = parts.join(' ') + (parts.length === 1 ? ' ' : '');
    }
  }

  // ---------------- ZERO-DEPENDENCY ZIP ARCHIVER ----------------
  const CRC32_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) {
        c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      }
      table[i] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function createZipBlob(fileEntries) {
    const now = new Date();
    const dosTime = ((now.getHours() & 0x1f) << 11) | ((now.getMinutes() & 0x3f) << 5) | ((now.getSeconds() >> 1) & 0x1f);
    const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) | (((now.getMonth() + 1) & 0x0f) << 5) | (now.getDate() & 0x1f);

    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const entry of fileEntries) {
      const nameBytes = textEncoder.encode(entry.path);
      const dataBytes = isImageDataUrl(entry.content)
        ? dataUrlToBytes(entry.content)
        : textEncoder.encode(entry.content);
      const checksum = crc32(dataBytes);

      const localHeader = new ArrayBuffer(30 + nameBytes.length);
      const lv = new DataView(localHeader);
      lv.setUint32(0, 0x04034b50, true); // Local file header signature
      lv.setUint16(4, 20, true); // Version needed
      lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
      lv.setUint16(8, 0, true); // Compression: store (0)
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, checksum, true);
      lv.setUint32(18, dataBytes.length, true);
      lv.setUint32(22, dataBytes.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      new Uint8Array(localHeader, 30).set(nameBytes);

      localParts.push(new Uint8Array(localHeader), dataBytes);

      const centralHeader = new ArrayBuffer(46 + nameBytes.length);
      const cv = new DataView(centralHeader);
      cv.setUint32(0, 0x02014b50, true); // Central directory signature
      cv.setUint16(4, 20, true); // Version made by
      cv.setUint16(6, 20, true); // Version needed
      cv.setUint16(8, 0x0800, true); // UTF-8 flag
      cv.setUint16(10, 0, true); // Compression: store
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, checksum, true);
      cv.setUint32(20, dataBytes.length, true);
      cv.setUint32(24, dataBytes.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      new Uint8Array(centralHeader, 46).set(nameBytes);

      centralParts.push(new Uint8Array(centralHeader));
      offset += localHeader.byteLength + dataBytes.length;
    }

    let centralSize = 0;
    for (const part of centralParts) centralSize += part.length;

    const eocd = new ArrayBuffer(22);
    const ev = new DataView(eocd);
    ev.setUint32(0, 0x06054b50, true); // End of central directory signature
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, fileEntries.length, true);
    ev.setUint16(10, fileEntries.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return new Blob([...localParts, ...centralParts, new Uint8Array(eocd)], { type: 'application/zip' });
  }

  function getExportableProjectFiles() {
    const w = ws();
    const mainFile = LANG_META[state.lang].file;

    // Include input.txt only if it was actually used (edited, redirected, run in input mode, or referenced in code)
    const codeRefsInput = Object.entries(w.files).some(
      ([name, content]) => name !== 'input.txt' && typeof content === 'string' && content.includes('input.txt')
    );
    const shouldIncludeInput =
      (w.inputUsed || codeRefsInput) &&
      typeof w.files['input.txt'] === 'string' &&
      w.files['input.txt'].trim().length > 0;

    return Object.keys(w.files)
      .filter((name) => (name === 'input.txt' ? shouldIncludeInput : true))
      .sort((a, b) => {
        if (a === mainFile) return -1;
        if (b === mainFile) return 1;
        return a.localeCompare(b);
      });
  }

  function sanitizeProjectName(raw) {
    const cleaned = (raw || '')
      .trim()
      .replace(/[\\/:*?"<>|]+/g, '-')
      .replace(/^\.+|\.+$/g, '')
      .replace(/\s+/g, '-');
    return cleaned || `proginschool-${state.lang}`;
  }

  function renderProjectModalFilePreview() {
    const folder = sanitizeProjectName(projectNameInputEl.value);
    const files = getExportableProjectFiles();
    projectFilesListEl.innerHTML = '';
    for (const f of files) {
      const li = document.createElement('li');
      li.textContent = `${folder}/${f}`;
      projectFilesListEl.appendChild(li);
    }
  }

  function openProjectDownloadModal() {
    closeAllPopovers();
    projectNameInputEl.value = `proginschool-${state.lang}`;
    renderProjectModalFilePreview();
    projectModalEl.hidden = false;
    requestAnimationFrame(() => {
      projectNameInputEl.focus();
      projectNameInputEl.select();
    });
  }

  function closeProjectDownloadModal() {
    projectModalEl.hidden = true;
  }

  function triggerBlobDownload(blob, filename, mimeType) {
    // Native Android APK WebView bridge: save directly to device Downloads/ folder
    if (window.AndroidIDE && typeof window.AndroidIDE.saveBase64File === 'function') {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        const comma = result.indexOf(',');
        const b64 = comma >= 0 ? result.slice(comma + 1) : result;
        window.AndroidIDE.saveBase64File(filename, b64, mimeType || 'application/octet-stream');
      };
      reader.readAsDataURL(blob);
      return;
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function downloadProjectArchive(rawName) {
    const folder = sanitizeProjectName(rawName);
    const w = ws();
    const files = getExportableProjectFiles();
    const entries = files.map((f) => ({
      path: `${folder}/${f}`,
      content: w.files[f] || '',
    }));

    const blob = createZipBlob(entries);
    triggerBlobDownload(blob, `${folder}.zip`, 'application/zip');
  }

  // ---------------- RESIZABLE SPLITTERS ----------------
  function setupMainSplitter() {
    let dragging = false;
    const onPointerDown = (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      dragging = true;
      mainSplitterEl.classList.add('is-dragging');
      document.body.classList.add('is-resizing');
      mainSplitterEl.setPointerCapture?.(e.pointerId);
    };
    const onPointerMove = (e) => {
      if (!dragging) return;
      const rect = workspaceEl.getBoundingClientRect();
      const wsDir = getComputedStyle(workspaceEl).flexDirection;
      let ratio = 54;
      if (wsDir === 'row') ratio = ((e.clientX - rect.left) / rect.width) * 100;
      else if (wsDir === 'row-reverse') ratio = ((rect.right - e.clientX) / rect.width) * 100;
      else if (wsDir === 'column') ratio = ((e.clientY - rect.top) / rect.height) * 100;
      else if (wsDir === 'column-reverse') ratio = ((rect.bottom - e.clientY) / rect.height) * 100;
      state.splitMain = Math.min(78, Math.max(22, ratio));
      applySplitRatios();
      editor.refresh();
    };
    const onPointerUp = () => {
      if (!dragging) return;
      dragging = false;
      mainSplitterEl.classList.remove('is-dragging');
      document.body.classList.remove('is-resizing');
      saveStorage('splitMain', state.splitMain.toFixed(1));
      editor.refresh();
    };
    mainSplitterEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    mainSplitterEl.addEventListener('dblclick', () => {
      state.splitMain = 54;
      applySplitRatios();
      saveStorage('splitMain', '54');
      editor.refresh();
    });
  }

  function setupStdinSplitter() {
    let dragging = false;
    const onPointerDown = (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      dragging = true;
      stdinSplitterEl.classList.add('is-dragging');
      document.body.classList.add('is-resizing');
      stdinSplitterEl.setPointerCapture?.(e.pointerId);
    };
    const onPointerMove = (e) => {
      if (!dragging) return;
      const rect = ioAreaEl.getBoundingClientRect();
      const isCol = getComputedStyle(ioAreaEl).flexDirection === 'column';
      const ratio = isCol
        ? ((e.clientY - rect.top) / rect.height) * 100
        : ((e.clientX - rect.left) / rect.width) * 100;
      state.splitStdin = Math.min(58, Math.max(18, ratio));
      applySplitRatios();
    };
    const onPointerUp = () => {
      if (!dragging) return;
      dragging = false;
      stdinSplitterEl.classList.remove('is-dragging');
      document.body.classList.remove('is-resizing');
      saveStorage('splitStdin', state.splitStdin.toFixed(1));
    };
    stdinSplitterEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    stdinSplitterEl.addEventListener('dblclick', () => {
      state.splitStdin = 34;
      applySplitRatios();
      saveStorage('splitStdin', '34');
    });
  }

  function setupPlotSplitter() {
    let dragging = false;
    const onPointerDown = (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      dragging = true;
      plotSplitterEl.classList.add('is-dragging');
      document.body.classList.add('is-resizing');
      plotSplitterEl.setPointerCapture?.(e.pointerId);
    };
    const onPointerMove = (e) => {
      if (!dragging) return;
      const codeRect = codeAreaEl.getBoundingClientRect();
      const isCol = getComputedStyle(codeAreaEl).flexDirection === 'column';
      const ratio = isCol
        ? ((codeRect.bottom - e.clientY) / codeRect.height) * 100
        : ((codeRect.right - e.clientX) / codeRect.width) * 100;
      state.splitPlot = Math.min(75, Math.max(20, ratio));
      applySplitRatios();
      editor.refresh();
    };
    const onPointerUp = () => {
      if (!dragging) return;
      dragging = false;
      plotSplitterEl.classList.remove('is-dragging');
      document.body.classList.remove('is-resizing');
      saveStorage('splitPlot', state.splitPlot.toFixed(1));
      editor.refresh();
    };
    plotSplitterEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    plotSplitterEl.addEventListener('dblclick', () => {
      state.splitPlot = 42;
      applySplitRatios();
      saveStorage('splitPlot', '42');
      editor.refresh();
    });
  }

  // ---------------- EVENTS ----------------
  langTriggerEl.addEventListener('click', (e) => {
    e.stopPropagation();
    const opening = langMenuEl.hidden;
    closeAllPopovers();
    if (opening) {
      langMenuEl.hidden = false;
      langTriggerEl.setAttribute('aria-expanded', 'true');
    }
  });

  langMenuEl.addEventListener('click', (e) => {
    const opt = e.target.closest('[data-lang]');
    if (!opt) return;
    applyLang(opt.dataset.lang);
    closeAllPopovers();
  });

  localeTriggerEl.addEventListener('click', (e) => {
    e.stopPropagation();
    const opening = localeMenuEl.hidden;
    closeAllPopovers();
    if (opening) {
      localeMenuEl.hidden = false;
      localeTriggerEl.setAttribute('aria-expanded', 'true');
    }
  });

  localeMenuEl.addEventListener('click', (e) => {
    const opt = e.target.closest('[data-locale]');
    if (!opt) return;
    applyLocale(opt.dataset.locale);
    closeAllPopovers();
  });

  fileTriggerEl.addEventListener('click', (e) => {
    e.stopPropagation();
    const opening = fileMenuEl.hidden;
    closeAllPopovers();
    if (opening) {
      renderFileMenu();
      fileMenuEl.hidden = false;
      fileTriggerEl.setAttribute('aria-expanded', 'true');
    }
  });

  newFileBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    closeAllPopovers();
    const defaultName = state.lang === 'python' ? 'utils.py' : state.lang === 'cpp' ? 'helper.h' : 'helper.h';
    const input = window.prompt(t().newFilePrompt, defaultName);
    if (!input || !input.trim()) return;
    const clean = normalizePath(input.trim(), '');
    if (!clean) return;
    if (ws().files[clean] === undefined) vfsWriteFile(clean, '');
    openFileInEditor(clean);
    editor.focus();
  });

  uploadFileBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    closeAllPopovers();
    fileUploadInputEl.value = '';
    fileUploadInputEl.click();
  });

  async function handleUploadedFiles(fileList) {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    let lastOpened = null;
    for (const f of files) {
      const isImg = isImageFilename(f.name) || (f.type && f.type.startsWith('image/'));
      const maxSize = isImg ? 2 * 1024 * 1024 : 512 * 1024;
      if (f.size > maxSize) continue;
      const content = isImg ? await readFileAsDataUrl(f) : await f.text();
      const targetPath = ws().cwd ? `${ws().cwd}/${f.name}` : f.name;
      const clean = normalizePath(targetPath, '');
      vfsWriteFile(clean, content);
      lastOpened = clean;
    }
    if (lastOpened) openFileInEditor(lastOpened);
  }

  fileUploadInputEl.addEventListener('change', async () => {
    await handleUploadedFiles(fileUploadInputEl.files);
  });

  appHelpBtn.addEventListener('click', () => openHelpModal('app'));
  helpBtn.addEventListener('click', () => openHelpModal('terminal'));
  stdinHelpBtn.addEventListener('click', () => openHelpModal('stdin'));

  closeHelpModalBtn.addEventListener('click', closeHelpModal);
  helpModalEl.addEventListener('click', (e) => {
    if (e.target === helpModalEl) closeHelpModal();
  });

  document.addEventListener('click', (e) => {
    if (
      !langDropdownEl.contains(e.target) &&
      !localeDropdownEl.contains(e.target) &&
      !fileDropdownEl.contains(e.target)
    ) {
      closeAllPopovers();
    }
  });

  layoutSwitchEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-layout]');
    if (btn) applyLayout(btn.dataset.layout);
  });

  modeSwitchEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-mode]');
    if (btn) applyMode(btn.dataset.mode);
  });

  themeBtn.addEventListener('click', () => {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
  });

  presentationBtn.addEventListener('click', togglePresentationMode);
  fullscreenBtn.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', () => {
    updateFullscreenUI();
    requestAnimationFrame(() => editor.refresh());
  });
  document.addEventListener('webkitfullscreenchange', () => {
    updateFullscreenUI();
    requestAnimationFrame(() => editor.refresh());
  });

  runBtn.addEventListener('click', toggleRunOrStop);
  resetProjectBtn.addEventListener('click', resetAllProjectsAndCache);

  workspaceEl.addEventListener('click', (e) => {
    const colBtn = e.target.closest('[data-pane-collapse]');
    if (colBtn) {
      e.stopPropagation();
      togglePaneCollapse(colBtn.dataset.paneCollapse);
      return;
    }
    const maxBtn = e.target.closest('[data-pane-max]');
    if (maxBtn) {
      e.stopPropagation();
      togglePaneMaximize(maxBtn.dataset.paneMax);
      return;
    }
    const collapsedHeader = e.target.closest('.pane.is-collapsed > .pane-header');
    if (collapsedHeader) {
      const paneEl = collapsedHeader.closest('.pane[data-pane]');
      if (paneEl && paneEl.dataset.pane) {
        togglePaneCollapse(paneEl.dataset.pane);
      }
    }
  });

  window.addEventListener('pagehide', () => touchSessionActivity(true));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') touchSessionActivity(true);
  });

  closeStdinBtn.addEventListener('click', () => applyMode('interactive'));

  clearStdinBtn.addEventListener('click', () => {
    stdinInputEl.value = '';
    vfsWriteFile('input.txt', '');
    ws().inputUsed = false;
    persistWorkspace();
    updateStdinMeta();
    stdinInputEl.focus();
  });

  stdinInputEl.addEventListener('input', () => {
    const w = ws();
    w.files['input.txt'] = stdinInputEl.value;
    w.inputUsed = stdinInputEl.value.trim().length > 0;
    persistWorkspace();
    updateStdinMeta();
    if (w.activeFile === 'input.txt' && editor.getValue() !== stdinInputEl.value) {
      suppressEditorChange = true;
      editor.setValue(stdinInputEl.value);
      suppressEditorChange = false;
    }
  });

  clearConsoleBtn.addEventListener('click', clearConsole);
  restartReplBtn.addEventListener('click', restartRepl);
  closePlotBtn.addEventListener('click', closePlotPane);
  downloadPlotBtn.addEventListener('click', downloadActivePlot);
  plotPrevBtn.addEventListener('click', () => {
    if (state.plotIndex > 0) {
      state.plotIndex--;
      renderPlotPane();
    }
  });
  plotNextBtn.addEventListener('click', () => {
    if (state.plotIndex < state.plots.length - 1) {
      state.plotIndex++;
      renderPlotPane();
    }
  });

  tabTerminalBtn.addEventListener('click', () => switchConsoleTab('terminal'));
  tabReplBtn.addEventListener('click', () => switchConsoleTab('repl'));

  resetCodeBtn.addEventListener('click', () => {
    if (ws().activeFile === LANG_META[state.lang].file) {
      editor.setValue(TEMPLATES[state.lang]);
      editor.focus();
    }
  });

  clearCodeBtn.addEventListener('click', () => {
    editor.setValue('');
    editor.focus();
  });

  copyCodeBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(editor.getValue());
      copyCodeBtn.classList.add('is-copied');
      copyCodeBtn.title = t().copied;
      setTimeout(() => {
        copyCodeBtn.classList.remove('is-copied');
        copyCodeBtn.title = t().copyTitle;
      }, 1200);
    } catch {
      // ignore
    }
  });

  downloadCodeBtn.addEventListener('click', () => {
    const filePath = ws().activeFile || LANG_META[state.lang].file;
    const filename = filePath.split('/').pop() || 'code.txt';
    const blob = new Blob([editor.getValue()], { type: 'text/plain;charset=utf-8' });
    triggerBlobDownload(blob, filename, 'text/plain');
  });

  downloadProjectBtn.addEventListener('click', openProjectDownloadModal);

  closeProjectModalBtn.addEventListener('click', closeProjectDownloadModal);
  cancelProjectModalBtn.addEventListener('click', closeProjectDownloadModal);
  projectModalEl.addEventListener('click', (e) => {
    if (e.target === projectModalEl) closeProjectDownloadModal();
  });

  projectNameInputEl.addEventListener('input', renderProjectModalFilePreview);

  projectModalFormEl.addEventListener('submit', (e) => {
    e.preventDefault();
    downloadProjectArchive(projectNameInputEl.value);
    closeProjectDownloadModal();
  });

  zoomOutBtn.addEventListener('click', () => applyZoom(state.zoom - 10));
  zoomInBtn.addEventListener('click', () => applyZoom(state.zoom + 10));
  zoomResetBtn.addEventListener('click', () => applyZoom(100));

  termZoomOutBtn.addEventListener('click', () => applyTermZoom(state.termZoom - 10));
  termZoomInBtn.addEventListener('click', () => applyTermZoom(state.termZoom + 10));
  termZoomResetBtn.addEventListener('click', () => applyTermZoom(100));

  terminalCmdInputEl.addEventListener('input', () => {
    // Handle mobile soft keyboards (Android Gboard) that emit newline via input instead of keydown Enter
    if (terminalCmdInputEl.value.includes('\n')) {
      const cmd = terminalCmdInputEl.value.replace(/\r?\n/g, '');
      terminalCmdInputEl.value = '';
      executeTerminalLine(cmd);
    }
  });

  terminalCmdInputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const cmd = terminalCmdInputEl.value.replace(/\r?\n/g, '');
      terminalCmdInputEl.value = '';
      executeTerminalLine(cmd);
    } else if (e.key === 'ArrowUp') {
      if (state.cmdHistory.length === 0) return;
      e.preventDefault();
      state.historyIdx = Math.max(0, state.historyIdx - 1);
      terminalCmdInputEl.value = state.cmdHistory[state.historyIdx] || '';
    } else if (e.key === 'ArrowDown') {
      if (state.cmdHistory.length === 0) return;
      e.preventDefault();
      state.historyIdx = Math.min(state.cmdHistory.length, state.historyIdx + 1);
      terminalCmdInputEl.value = state.cmdHistory[state.historyIdx] || '';
    } else if (e.key === 'Tab') {
      e.preventDefault();
      handleShellAutocomplete();
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      clearConsole();
    }
  });

  consoleBodyEl.addEventListener('click', (e) => {
    if (e.target.closest('a, button')) return;
    const sel = window.getSelection();
    if (sel && sel.toString().length > 0) return;
    if (state.waitingInput && activeInlineInputEl) {
      activeInlineInputEl.focus();
    } else if (!state.isRunning) {
      terminalCmdInputEl.focus();
    }
  });

  replCmdInputEl.addEventListener('input', () => {
    // Handle mobile soft keyboards (Android Gboard) & multi-line pastes emitting '\n'
    if (replCmdInputEl.value.includes('\n')) {
      const val = replCmdInputEl.value;
      replCmdInputEl.value = '';
      // If mobile soft Enter appended a single trailing newline, strip only that trailing Enter
      const cleaned = val.endsWith('\n') && val.indexOf('\n') === val.length - 1 ? val.slice(0, -1) : val;
      submitReplText(cleaned);
    }
  });

  replCmdInputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const line = replCmdInputEl.value.replace(/\r?\n/g, '');
      replCmdInputEl.value = '';
      submitReplText(line);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const start = replCmdInputEl.selectionStart;
      const end = replCmdInputEl.selectionEnd;
      const val = replCmdInputEl.value;
      replCmdInputEl.value = val.slice(0, start) + '    ' + val.slice(end);
      replCmdInputEl.setSelectionRange(start + 4, start + 4);
    } else if (e.key === 'Backspace' && !e.ctrlKey && !e.metaKey) {
      const start = replCmdInputEl.selectionStart;
      const end = replCmdInputEl.selectionEnd;
      if (start === end && start >= 4 && replCmdInputEl.value.slice(0, start).trim() === '') {
        e.preventDefault();
        const cut = start % 4 === 0 ? 4 : start % 4;
        replCmdInputEl.value = replCmdInputEl.value.slice(0, start - cut) + replCmdInputEl.value.slice(end);
        replCmdInputEl.setSelectionRange(start - cut, start - cut);
      }
    } else if (e.key === 'ArrowUp') {
      if (state.replHistory.length === 0) return;
      e.preventDefault();
      state.replHistoryIdx = Math.max(0, state.replHistoryIdx - 1);
      replCmdInputEl.value = state.replHistory[state.replHistoryIdx] || '';
      const len = replCmdInputEl.value.length;
      replCmdInputEl.setSelectionRange(len, len);
    } else if (e.key === 'ArrowDown') {
      if (state.replHistory.length === 0) return;
      e.preventDefault();
      state.replHistoryIdx = Math.min(state.replHistory.length, state.replHistoryIdx + 1);
      replCmdInputEl.value = state.replHistory[state.replHistoryIdx] || '';
      const len = replCmdInputEl.value.length;
      replCmdInputEl.setSelectionRange(len, len);
    } else if (e.key === 'c' && e.ctrlKey) {
      const sel = window.getSelection();
      if (!sel || sel.toString().length === 0) {
        e.preventDefault();
        cancelReplBuffer();
      }
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      clearConsole();
    }
  });

  replBodyEl.addEventListener('click', (e) => {
    if (e.target.closest('a, button')) return;
    const sel = window.getSelection();
    if (sel && sel.toString().length > 0) return;
    if (state.waitingInput && activeInlineInputEl) {
      activeInlineInputEl.focus();
    } else if (!state.replRunning) {
      replCmdInputEl.focus();
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeAllPopovers();
      closeHelpModal();
      closeProjectDownloadModal();
    } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      toggleRunOrStop();
    }
  });

  // Mobile / tablet virtual keyboard viewport adaptation
  function syncVisualViewportHeight() {
    if (window.visualViewport) {
      document.documentElement.style.setProperty('--app-height', `${Math.round(window.visualViewport.height)}px`);
      editor.refresh();
      if (editor.hasFocus()) {
        editor.scrollIntoView(editor.getCursor(), 36);
      } else if (state.waitingInput || document.activeElement === terminalCmdInputEl) {
        scrollConsoleToBottom(state.replRunning ? 'repl' : 'terminal');
      } else if (document.activeElement === replCmdInputEl) {
        scrollConsoleToBottom('repl');
      }
    }
  }

  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncVisualViewportHeight);
    syncVisualViewportHeight();
  }

  window.addEventListener('resize', () => {
    syncPaneWindowStates();
    editor.refresh();
  });

  // ---------------- INIT ----------------
  applyTheme(state.theme);
  applyLayout(state.layout);
  applyZoom(state.zoom);
  applyTermZoom(state.termZoom);
  syncLangIndicator(state.lang);
  syncConsoleTabsVisibility();
  openFileInEditor(ws().activeFile);
  stdinInputEl.value = ws().files['input.txt'] || '';
  applyMode(state.mode);
  applyLocale(state.locale);
  updatePs1Path();
  setupMainSplitter();
  setupStdinSplitter();
  setupPlotSplitter();

  // Eagerly preload core Python & C/C++ runtimes immediately on page open
  // so the first Run is fast (extra packages like numpy/requests still load on demand).
  preloadRuntime(runtimeKeyForLang(state.lang));
  preloadRuntime(state.lang === 'python' ? 'cpp' : 'python');
})();
