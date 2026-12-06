S91 = "98-51-IN-SPC-00007 Sec. 9.1\n999-98-IN-SPC-00007 Sec. 9.1"
TQ = [
 (72, S91, "Open", [
  ("Contractor TQ1","","QN - VENDOR shall provide machine monitoring cabinets in ITR. For distributed I/O connection to main chassis in ITR for Orbit 60 , necessary fiber optic patch panels for fiber optic cabling connection from field for main chassis in ITR , fiber patch cords, necessary fiber to copper converters shall be provided ; Orbit 60 input cards, data capture and display hardware, interface modules, communication between MMS racks and CPMS server, PIN switches, necessary copper to fiber converters for linking with PIN network, fiber optic patch panels, communication modules to the existing System 1 network shall be provided. Hardwired trip signals to the plant IPS or Compressor Control panel and redundant MODBUS over RS-485 serial links to DCS shall be provided.\nQS - VENDOR shall provide machine monitoring cabinets in SIH. For distributed I/O connection to main chassis in SIH for Orbit 60 , necessary fiber optic patch panels for fiber optic cabling connection from field for main chassis in SIH , fiber patch cords, necessary fiber to copper converters shall be provided; Orbit 60 input cards, data capture and display hardware, interface modules, communication between MMS racks and CPMS server, RTIS switches, necessary copper to fiber converters for linking with RTIS network, fiber optic patch panels, communication modules to the existing System 1 network shall be provided. Hardwired trip signals to the plant PESD or Compressor Control panel and redundant MODBUS over RS-485 serial links to DCS shall be provided."),
  ("Vendor Reply","12-Oct-26","Refer to Deviation/Clarification List"),
  ("Contractor Reply","17-Nov-26","Vendor to refer Company/EPC Response in (Clarification/Deviation Register, Item no. 46): Noted & Accepted. Vendor to include this in the offer. Vendor to confirm whether site survey, tie-in engineering, software modifications, licenses, FAT, SAT, and commissioning support are included in the bid price or treated as separate change orders."),
  ("Vendor Reply","24-Nov-26","Refer to Deviation/Clarification List point 45, 46")]),
 (73, S91, "Open", [
  ("Contractor TQ1","","MMS racks shall have diagnostic data network connection to CPMS via OPC link. CPMS shall have communication with DCS for process data transfer which are required for CPMS. OPC communication shall be OPC UA."),
  ("Vendor Reply","12-Oct-26","MMS rack will be communicated to CPMS via CMM network (using Bently standard protocol). CPMS license has included OPC import/export license that can communicate with DCS via OPC/"),
  ("Contractor Reply","17-Nov-26","Noted & Acceptable."),
  ("Vendor Reply","24-Nov-26",""),
  ("Contractor Reply","1-Dec-26","CPMS to DCS shall be OPC UA. As per Spec Clause 9.3.5, OPC Server for interface with PIN network will be provided by Vendor as a common redundant OPC server.")]),
 (74, S91, "Open", [
  ("Contractor TQ1","","QN - Shutdown protection and annunciation by the plant IPS for the high-high vibration and temperature. Connection to the IPS shall be through dedicated hardwired signal cable. Vendor to comply.\nQS - Shutdown protection and annunciation by the plant PESD for the high-high vibration and temperature. Connection to the PESD shall be through dedicated hardwired signal cable. Vendor to comply."),
  ("Vendor Reply","12-Oct-26","Two relay output channels are considered for each fan. Please confirm approval on rack layout"),
  ("Contractor Reply","17-Nov-26","Noted & Acceptable."),
  ("Vendor Reply","24-Nov-26","Closed"),
  ("Contractor Reply","1-Dec-26","Sharing one module for two different machines is not acceptable. BN response is not acceptable.")]),
 (75, S91, "Closed", [
  ("Contractor TQ1","","Vendor to comply below requirements:\na. Vendor shall provide Interface for serial transfer of data to DCS for historical recording.\nb. Connection to the DCS to receive process variables required for analysis and interpretation of vibration data.\nc. Interface with plant DCS for data exchange, e.g. equipment data from MMS to DCS and process data from DCS to CPMS."),
  ("Vendor Reply","12-Oct-26","Comply"),
  ("Contractor Reply","17-Nov-26","Noted & Acceptable."),
  ("Vendor Reply","24-Nov-26","Closed")]),
 (76, "98-51-IN-SPC-00007 Sec. 17 & 18\n999-98-IN-SPC-00007 Sec. 17 & 18", "Open", [
  ("Contractor TQ1","","Vendor shall refer mentioned MMS specifications for section 17 & 18 (both QN and QS) and confirm the compliance."),
  ("Vendor Reply","12-Oct-26","Refer to Deviation/Clarification List"),
  ("Contractor Reply","17-Nov-26","The point is not listed in the Deviation/Clarification List. Vendor to confirm lead time after PO and document approval freeze."),
  ("Vendor Reply","24-Nov-26","Refer to Deviation/Clarification List point 37, 74. Our lead time is 52 weeks after design free")]),
 (77, "98-51-IN-SPC-00007 Sec. 19\n999-98-IN-SPC-00007 Sec. 19", "Open", [
  ("Contractor TQ1","","Tie-in dossiers must be prepared and approved by COMPANY for all tie-in points with the existing plant. VENDOR shall provide all necessary information to assist EPC CONTRACTOR in the preparation of the tie-in dossiers. Vendor shall perform Field survey must take place prior to completing the tie-in dossiers to ensure spare availability and to verify \"As-built\" documents. Tie-in with existing CPMS, PIN network to be verified and suitable design shall be provided to achieve the tie-in with the existing CPMS."),
  ("Vendor Reply","12-Oct-26","Site survey PO shall be placed to carry out such details"),
  ("Contractor Reply","17-Nov-26","Vendor to refer Company/EPC Response in (Clarification/Deviation Register, Item no. 37 & 74): Specification requires integration with existing System 1 installations at MCB and HQ through PIN. Vendor to confirm."),
  ("Vendor Reply","24-Nov-26","Refer to Deviation/Clarification List point 37, 74")]),
 (78, "", "Open", [
  ("Contractor TQ2","4-Nov-26","Vendor to Comply Project Vendor List."),
  ("Vendor Reply","12-Oct-26","Please share the Project Vendor list for Baker review"),
  ("Contractor Reply","17-Nov-26",""),
  ("Vendor Reply","24-Nov-26","")]),
 (79, "", "Closed", [
  ("Contractor TQ2","4-Nov-26","Please advise if there are any field sensor cable length limitations to guarantee high signal quality."),
  ("Vendor Reply","12-Oct-26","The recommended cable length between the Bently Nevada sensor and the O60 rack is 1,000 ft (approximately 305 m)."),
  ("Contractor Reply","17-Nov-26",""),
  ("Vendor Reply","24-Nov-26","")]),
 (80, "", "Closed", [
  ("Contractor TQ1","4-Nov-26","The design life for the facilities is 30 years. All material, equipment and facilities for the Project shall have a minimum design life of 30 years. Design life for control and safety systems shall be 15 years with proper obsolescence management plan to meet the facility design life. The obsolescence should be managed according to IEC 62402 and aligned with COMPANY obsolescence management plan. All technologies shall be supported by the VENDOR for a minimum of 15 years from the placement of order or 10 years from end of warranty, whichever period ends last. Vendor to confirm."),
  ("Vendor Reply","17-Nov-26","The Bently Nevada Orbit 60, our latest Protection and Condition monitoring System, is currently in Phase 1. Hardware is released for sales with full support including ongoing enhancements, custom modifications, new spare parts and full repair capabilities.\nBH's Bently Nevada, will provide full support for Qatar Energy LNG project and will support the protection and monitoring solution for next 30 years"),
  ("Contractor Reply","24-Nov-26","Noted & Acceptable.")]),
 (81, "", "Closed", [
  ("Contractor TQ1","4-Nov-26","Please clarify whether System 1 subscription remains functional after completion of the 60-month subscription period.\nVendor to clarify the following :\n1) subscription licensing, 2) Post-subscription functionality, 3) Cost of annual renewal, 4) Long-Term Licensing Strategy & 5) Software support duration"),
  ("Vendor Reply","","Refer to Clarification/Deviation List point #75"),
  ("Contractor Reply","24-Nov-26","Noted & Acceptable.")]),
 (82, "", "Closed", [
  ("Contractor TQ1","4-Nov-26","Vendor to provide compliance on Packing, marking & preservation as per COMPANY'S specificationsAs per CO2S-SSG-IN-REQ-00003 Section 15"),
  ("Vendor Reply","18-Nov-26","Refer to updated Clarification/Deviation list. Point 88"),
  ("Contractor Reply","24-Nov-26","Noted & Acceptable.")]),
 (83, "", "", [("Contractor TQ1","",""),("Vendor Reply","",""),("Contractor Reply","","")]),
 (84, "", "", [("Contractor TQ1","",""),("Vendor Reply","",""),("Contractor Reply","","")]),
]
HEADER = {
 "Company": "Qatar Energy LNG",
 "Project": "EPC AGREEMENT FOR CO2 SEQUESTRATION PROJECT",
 "Location": "QATARENERGY LNG North (All Trains) and South (Trains-1/2/3), Qatar",
 "VENDOR NAME": "Baker Hughes",
 "QUOTATION NO.": "2813140 REV 2 dtd. 28th Aug. 26",
 "Title": "# Baker Hughes Clarification list for MMS",
 "Contract No.": "LTC/C/TEC/… (사진에서 잘림)",
 "MR No.": "CO2S-SSG-IN-REQ-00003",
 "Last updated": "01st Dec 26",
}
