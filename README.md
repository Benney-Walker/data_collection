# Member data collection: web pages

- `/` is the data collectors' form. `/admin` adds assemblies, searches and shows their records as they are saved, and downloads each one's members as Excel or CSV. It also uploads an Excel file of existing members into an assembly: `src/readXlsx.js` reads the file and `src/importRows.js` checks each row before anything is saved.
- `/admin` also shows people with the same name, date of birth and assembly side by side, so the admin can keep one or all of them (`src/Duplicates.jsx`). Sets kept earlier stay on that page, so the choice can be changed. The backend finds them and remembers the ones kept. Nothing is refused or deleted automatically.
- `/admin` asks for a login first (`src/Login.jsx`). The backend keeps the session and puts its id in a cookie that scripts can't read. For the cookie to work in every browser, the admin's requests go to `/api` on the pages' own address, and `vercel.json` passes them on to the backend. Change the backend's address there too if it ever moves. The username and password are set on the backend.
- The questions, dropdowns and CSV columns all come from `src/questions.js`.
- Set `VITE_API_URL` to the backend's address when building. It defaults to `http://localhost:8080`.
- The backend is in the `DataCollection` repository.
