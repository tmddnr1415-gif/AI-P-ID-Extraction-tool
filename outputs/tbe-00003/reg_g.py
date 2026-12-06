import importlib.util, os
d = os.path.dirname(__file__)
def _l(n):
    s = importlib.util.spec_from_file_location(n, os.path.join(d, n + ".py")); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
B = _l("reg_b"); C = _l("reg_c")
SPS = "999-98-IN-SPC-00007"
CR = ("Clarification","Clarification Required")
DV = ("Deviation","Deviate")
SI = "Site survey and existing-system information are required"
SSO = "Site survey, Onsite service (SAT, iSAT) will be separate PO to Qatar local entity."
IF = "preFAT/FAT procedure will be submitted during project execution.\niFAT will be charged at time & material based on service rate sheet"
PATCH = {
 56: ("1. This deviation is subject to Company approval.\n2. Hardwired trip signals to the plant IPS/PESD or Compressor Control panel.\nRedundant MODBUS over RS-485 serial links to DCS shall be provided.", "", "Open"),
 57: ("Noted. All vibration probes/sensors are supplied by ACHE/Package Vendor and not by Baker Hughes.", "", "Closed"),
 58: (B.REG[11][11], "", "Open"),
 59: (C.PATCH[25][0], "", "Open"),
}
desc31 = B.REG[18][4]
REG = [
 (60, SPS, "10.9", "34", B.REG[13][4], *DV, "", "SIL2 certified Orbit 60 is quoted.", "Refer to Point 26", "",
  "Vendor to comply with requested to the requirements and that shall be verified through receipt of post order documentation per below.\nSIL3 voted outputs where required. Vendor to provide SIL compliance matrix identifying Sensors, Orbit 60 modules, Relay modules, Final achieved SIL level & SIL verification responsibility.", "", "Open"),
 (61, SPS, "12.1", "36", B.REG[14][4].replace("inside ITR building", "inside SIH building").replace("in ITR and MCB", "in SIH and CCB"), *CR, "", B.REG[14][8], "", "", None, "", None),
 (62, SPS, "12.1", "37", B.REG[15][4], *DV, "", B.REG[15][8], "", "", None, "", None),
 (63, SPS, "240", "40", "5. Integration / Tie-in with existing MMS Bently Nevada CPMS in CCB through Plant Information Network. This shall include any requirement for upgrading the existing CPMS software version for compatibility with the new supplied system.",
  *DV, "", "There is no PIN network available on QS, but just L2 network. Please refer to System Architecture Drawing. A site survey and existing-system data are required",
  "QatarEnergy to advise on the location for the new FOC cabinet at CCB. During site survey existing FOC cabinet and MMS switch currently integrated with the existing MMS do… for this project. (사진에서 일부 잘림)", "", None, "", None),
 (64, SPS, "240", "40", "7. Integration with existing RTIS.", *CR, "", SI, SSO, "", None, "", None),
 (65, SPS, "240", "41", "27. COMPRESSOR VENDOR shall provide common CPMS server (condition and performance monitoring system) to monitor the condition and performance of the machinery (including advanced machinery diagnostics) as part of the CO2 compressor package and integration of existing CPMS network at CCB shall be performed by MISC VENDOR.", *CR, "", SI, SSO, "", None, "", None),
 (66, SPS, "240", "41", "28. Other dedicated MMS racks related to ACHE, chiller compressor, etc. (which are supplied by OTHERS) shall be connected to the common CPMS server provided by the EPC CONTRACTOR/MISC VENDOR and integrated by MISC VENDOR with existing CPMS network at CCB.", *CR, "", SI, SSO, "", None, "", None),
 (67, SPS, "240", "41", "29. EPC CONTRACTOR to have single point responsibility for all the required interfacing between the different machinery VENDORS/MISC VENDOR and COMPRESSOR VENDOR for integration and implementation of condition monitoring, performance monitoring and advanced diagnostics of different machinery into the existing CPMS network at CCB.", *CR, "", SI, SSO, "", None, "", None),
 (68, SPS, "14.2", "43", desc31.split("\n• All output devices")[0], *CR, "", "Standard Pre-FAT procedure from Baker Hughes shall be applied", "Refer to point 31", "", None, "", None),
 (69, SPS, "14.2", "44", "• All output devices fitted with loads giving maximum dissipation with the maximum design current – all cabinet door closed. VENDOR shall make a chart record for the temperature outside and inside the cabinet during the test. Any breakdown shall be submitted to EPC CONTRACTOR prior to FAT.", *CR, "", "Pre-FAT/FAT procedure will be submitted during project execution.\niFAT will be charged at time & material based on service rate sheet", "iFAT will be separate PO to Qatar local entity.", "", None, "", None),
 (70, SPS, "14.2.1", "44", C.REG[0][4], *CR, "", IF, "iFAT will be separate PO to Qatar local entity.", "", None, "", None),
]
