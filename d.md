ADDIS ABABA UNIVERSITY
College of Technology and Built Environment
Smart Lab Equipment Lending & Tracking System (SmartLab)
Semester Project Proposal
Course	Introduction to Mechatronics
Department	School of Mechanical & Industrial Engineering
Group	Group 4
Advisor	Ms. Tewedage
Duration	5 November 2026 – 14 January 2027
Estimated Budget	ETB 1,100 (see Section 9)
Executive Summary
SmartLab (Smart Lab Equipment Lending & Tracking System) addresses the way equipment is lent in Addis Ababa University's engineering laboratories. Lending is currently recorded by hand in a paper logbook, which makes it hard to know which items are available, who holds a given item, and which items are overdue; small components are lent with little or no record.
The proposed solution is a smartphone-based system with no dedicated hardware. The lab assistant uses the phone camera in the SmartLab mobile app to scan the QR code on the student's AAU ID card and the QR labels on items, while small unlabelled items are selected from the app's catalog with a quantity. A central server stores all lending records, enforces the rule that a student cannot borrow new items until previous items are returned, and sends email confirmations, reminders and overdue notices. Students can check item availability, and lab staff use a web dashboard to see all items and active loans.
The key objectives are to build the mobile app, server and staff dashboard; to register students using their AAU ID QR code and university email; to label the lab's equipment; and to test the complete system in a pilot at a lab counter. The project runs from 5 November 2026 to 14 January 2027, including testing, with an estimated budget of ETB 1,100.
1. Background
Engineering laboratories at Addis Ababa University lend equipment to students every day: Arduino boards, ESP32 development kits, sensors, modules and other electronic components. Some items are needed for a single lab session, others for several days of project work.
Lending is currently recorded by hand in a paper logbook. As discussed with our advisor during problem selection, this makes it hard to know which items are available, who holds a given item, and which items are overdue. This project proposes a mobile application, backed by a central server, that records every checkout and return by scanning QR codes with a smartphone camera. No dedicated hardware is needed.
2. Problem Statement
The paper-based lending process has the following problems:
•	No live record of who holds what. Finding the current borrower of an item means searching through handwritten entries.
•	Overdue items go unnoticed. There is no reminder when a borrowing period ends, so unreturned items are often discovered only at the end of the semester.
•	Slow and error-prone recording. Writing names, ID numbers and item details by hand takes time at the counter and produces illegible or incomplete records.
•	No availability information for students. Students cannot check whether an item is in stock before coming to the lab.
•	Small items are poorly tracked. Components such as sensors, LEDs and jumper wires are lent with little or no record of quantity.
3. Objectives
3.1 General Objective
To develop a smartphone-based lending system, supported by a central server, that records lab equipment checkouts and returns by QR scanning and tracks borrowed items until they are returned.
3.2 Specific Objectives
1.	Develop a mobile app that lets the lab assistant scan student ID cards and item QR labels with the phone camera.
2.	Register students by linking the QR code on their AAU ID card (which encodes the student's file number) to their student record and university email address.
3.	Label every item large enough with a QR code, and let small unlabelled items be selected from the app's catalog with a quantity.
4.	Enforce the lending rule that a student cannot borrow new items until all previously borrowed items have been returned.
5.	Send email confirmations on checkout and return, and reminders before and after an item's due time.
6.	Provide students with a view of item availability and their own borrowed items, and provide lab staff with a dashboard of all items and active loans.
7.	Test the complete system in a pilot at a university lab counter.
3.3 Performance Specifications and Constraints
The system will be considered successful if it meets the following targets:
Metric	Target	How it will be verified
QR scan success rate	At least 90% of scans of AAU ID cards and item labels succeed under normal lab lighting	Scan tests with different phones in the lab
Checkout time	60 seconds or less for an ID scan, one to five items and confirmation	Timed during the pilot and compared with the paper logbook
Lending rule	Every checkout attempt by a student with unreturned items is refused	Test cases with students holding unreturned items
Due-date reminder	Reminder email sent 24 hours before the due time	Email send times compared with due times
Overdue notice	Overdue email sent within 1 hour after the due time	Email send times compared with due times

The project works within the following constraints:
•	No dedicated hardware: the system uses only smartphones, the mobile app and a server.
•	Budget: approximately ETB 1,100.
•	Time: all work, including testing, must be completed by 14 January 2027.
•	Identity: students are identified by the existing QR code on their AAU ID card, which encodes their file number.
•	Connectivity: the app needs an internet connection to record transactions.
4. Scope and Limitations
4.1 Scope
•	One laboratory, with checkout and return handled by a lab assistant using a smartphone.
•	QR-labelled items, plus small items tracked by type and quantity.
•	Typical transactions of one to five items per student.
•	Student registration, lending records, email notifications, a student availability view and a staff dashboard.
4.2 Limitations
•	Small items without QR labels are recorded by type and quantity as entered by the lab assistant, not as individual units.
•	Identity rests on the AAU ID card. The lab assistant still checks that the person presenting the card matches the photo printed on it.
•	Item condition on return is recorded as judged by the lab assistant.
•	The app needs an internet connection to record transactions.
•	Integration with university registrar or clearance systems is outside the scope of this project.
5. Related Approaches
•	Paper logbooks and spreadsheets cost nothing to set up but give no live status, no reminders and no protection against incomplete records.
•	RFID tool cribs and smart cabinets read tagged tools automatically, but they need dedicated readers and tags, and RFID does not work with the QR code already on AAU ID cards.
•	Barcode and QR asset tracking is widely used in libraries and stores. QR labels are cheap to print and carry built-in error correction [1].
SmartLab uses the QR approach but reads codes with an ordinary smartphone camera, so it needs no scanners or other dedicated hardware, and it reuses the QR code already printed on every AAU ID card.
6. Proposed Methodology
6.1 System Overview
The system has three parts, shown in Figure 1:
•	Mobile app. One app with two roles. In lab assistant mode it scans ID cards and item labels with the phone camera to record checkouts and returns. In student mode it shows item availability and the student's own borrowed items and due times.
•	Server and database. Stores students, items and lending records, applies the lending rules, and sends email notifications.
•	Staff web dashboard. Lets lab staff manage the item catalog, see all active and overdue loans, and review returned-item condition records.
 
Figure 1. SmartLab system overview
6.2 Lending Workflow
Figure 2 shows the checkout and return process.
1.	Registration: the student's AAU ID QR code is scanned once, and the file number it encodes is linked to the student's name, ID number and university email.
2.	Checkout: the lab assistant scans the student's ID card. If the student has unreturned items, checkout is refused. Otherwise the assistant scans each labelled item and adds any small items from the catalog with their quantity, then confirms the list and the due time. The student receives a confirmation email.
3.	Monitoring: the server sends a reminder email before the due time and an overdue notice afterwards, and overdue items are shown on the staff dashboard.
4.	Return: the assistant scans the returned items and confirms any small items. The system matches them to the borrower's open record, the assistant marks each item as good or damaged, and the student receives a return confirmation. Once everything is returned, the student can borrow again.
 
Figure 2. Checkout and return workflow
6.3 Tools and Technologies
Area	Planned tools
Mobile app	React Native (Expo), using the phone camera for QR scanning
Server and database	Node.js with a PostgreSQL database
Staff dashboard	Web application
Notifications	Email to the student's university address
Item labels	Printed, laminated QR stickers

6.4 Testing and Evaluation
•	Scanning reliability: success rate of reading AAU ID cards and item labels with different phones under lab lighting.
•	Rule enforcement: confirm that students with unreturned items are blocked from borrowing.
•	Notifications: confirm that confirmation, reminder and overdue emails are sent at the right times.
•	Pilot: run the system at a lab counter, compare checkout time with the paper logbook, and collect feedback from lab assistants and students.
7. Expected Outcomes and Deliverables
•	A mobile app with lab assistant and student modes.
•	A server and database implementing the lending rules and email notifications.
•	A staff web dashboard.
•	QR labels applied to the lab's equipment.
•	Pilot results and a final project report with presentation.
8. Work Plan
All work, including testing, will be completed by 14 January 2027.
Activity	Nov
5	Nov
12	Nov
19	Nov
26	Dec
3	Dec
10	Dec
17	Dec
24	Dec
31	Jan
7	Jan
14	Milestone
Requirements & design
5 – 13 Nov												Requirements fixed
Server & database
14 Nov – 1 Dec												Server ready
Mobile app with QR scanning
24 Nov – 18 Dec												Checkout and return work end to end
Staff dashboard, emails & QR labels
12 – 26 Dec												Complete system ready
Integration & pilot testing
27 Dec – 9 Jan												Pilot data collected
Fixes, final testing & report
10 – 14 Jan												Ready for submission
Figure 3. Work plan (Gantt chart); shaded cells mark the weeks of each activity, starting 5 November 2026
9. Budget
The system runs on existing smartphones and free hosting tiers, so costs are limited to QR labels. Prices are estimates.
Item	Qty	Unit (ETB)	Total (ETB)
QR label sheets and lamination	1 lot	1,000	1,000
Server hosting (free student tier)	—	0	0
Smartphones (existing, lab assistant and students)	—	0	0
Contingency (10%)			100
Total			1,100
10. Conclusion
SmartLab replaces the paper lending logbook with a mobile app that scans student ID cards and item QR labels using an ordinary smartphone. It records who holds each item, enforces the rule that previous items must be returned before borrowing again, and reminds students by email when items are due. Because it needs no dedicated hardware, it is inexpensive to deploy and can be built and tested by 14 January 2027.
References
[1] ISO/IEC 18004:2024, Information technology — Automatic identification and data capture techniques — QR Code bar code symbology specification. International Organization for Standardization.
