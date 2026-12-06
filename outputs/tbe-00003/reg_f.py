import importlib.util, os
d = os.path.dirname(__file__)
def _l(n):
    s = importlib.util.spec_from_file_location(n, os.path.join(d, n + ".py")); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
A = _l("reg_a"); B = _l("reg_b")
SPS = "999-98-IN-SPC-00007"
CR = ("Clarification","Clarification Required")
DV = ("Deviation","Deviate")
SITE = "A site survey and existing-system data are required"
SSO = "Site survey, Onsite service (SAT, iSAT) will be separate PO to Qatar local entity."
BIDP = "Vendor to confirm whether site survey, tie-in engineering, software modifications, licenses, FAT, SAT, and commissioning support are included in the bid price or treated as separate change orders."
NA = "Noted & Accepted. Vendor to include this in the offer.\n\n" + BIDP + "\n" + A.SITEDEP
ICSPO = "Include ICS Security FAT, IFAT and SAT test scope demonstrating compliance with project cybersecurity requirements.\nVendor to confirm that the following are fully included after award of PO.\nExisting CPMS integration, MCB integration, HQ integration, Graphics modifications, Historical database integration, System-1 licensing & PIN network integration with no future cost implication."
PATCH = {
 43: ("Noted & Accepted.", "", "Closed"),
 44: (A.API, A.NOSHARE, "Open"),
 45: (NA, "", "Open"),
 46: (NA, "", "Open"),
 47: ("Refer Below reply.", "", "Open"),
 48: (ICSPO, "", "Open"),
 49: (A.SITEDEP, "", "Open"),
}
REG = [
 (50, SPS, "9.3.1", "25", B.REG[0][4], *CR, "", B.REG[0][8], "Refer to Point 13", "", B.REG[0][11], "", "Open"),
 (51, SPS, "9.3.4", "26", "1. The interface module shall provide means for programming the components of the system. The interface module shall provide a means of connecting the monitoring system to a CPMS server (see section 7). Machinery management systems can be interconnected through Plant Wide Network (PWN) to provide plant wide dynamic analysis monitoring System1 Servers and / or Viewers. Existing CPMS viewers are installed in the CCB, same shall be integrated with CPMS servers in the new SIH.",
  *CR, "", SITE, SSO, "", BIDP, "", "Open"),
 (52, SPS, "9.3.5", "26", B.REG[3][4], *CR, "", B.REG[3][8], "", "", "Noted & Accepted.", "", "Closed"),
 (53, SPS, "9.3.6", "27", B.REG[4][4], *DV, "", "TMR function is not available for Orbit 60", "Refer to Point 17", "", B.TMR, "", "Open"),
 (54, SPS, "9.3.9", "29", "5. CPMS shall be installed in a dedicated server (Windows Server Software) with a 21\" LCD screen. CPMS shall transfer scalar data and spectral data to RTIS via RTIS switches. RTIS switches shall be provided by VENDOR.",
  *CR, "", SITE, SSO, "", "As per 98-51-IN-SPC-00007, Clause No. 9.3.9, BN shall provide RTIS switches for communications of CPMS server.", "BN response is not acceptabel.\nBN shall provide RTIS switches for communications of CPMS server.", "Open"),
 (55, SPS, "9.5", "30", "The system shall be fully secured with all forms of ICS security threats while maintaining secured connectivity to other systems that require communication with MMS and CPMS. Detailed ICS security requirements are specified in \"doc. no. 999-98-IC-SPC-00001 (Specification for Industrial Control System (ICS) Security Engineering of CO2 Sequestration in QELNG South & W15 Injection Area. MMS and associated relevant accessories shall be ICS security certified reflecting the specific Security Levels (SL), associated details of meeting the requirements of IEC 62443-3-3 / IEC 62443-4-2. Certification shall be from the qualified/accredited certifying body. VENDOR shall ensure that \"No existing ICS security and network interfaces are broken\" in the brownfield systems while performing tie-ins / integration / SAT activities between greenfield systems and brownfield systems.",
  *CR, "", SITE, SSO, "", "Existing CPMS integration, MCB integration, HQ integration, Graphics modifications, Historical database integration, System-1 licensing & PIN network integration with no future cost implication.", "", "Open"),
 (56, SPS, "10.1", "31", B.REG[9][4].replace("ITR", "SIH").replace("MCB", "CCB"),
  *DV, "", "Bidder cannot confirm stainless-steel construction for all electronic connectors. OEM-standard qualified connector materials with appropriate tin-whisker mitigation are proposed.\n4-20mA Recorder output currently hasn't been quoted as Baker assuming that all monitoring signal is able to communicate with DCS via Modbus TCP/IP + RS485 converter", "Refer to Point 22", "", None, "", None),
 (57, SPS, "10.5", "32", B.REG[10][4], *CR, "", "Probes/Sensors are not in Baker Scope", "", "", None, "", None),
 (58, SPS, "10.7", "33", B.REG[11][4], *CR, "", B.REG[11][8], "Comply", "", None, "", None),
 (59, SPS, "10.8", "33", B.REG[12][4], *CR, "", B.REG[12][8], "Comply", "", None, "", None),
]
